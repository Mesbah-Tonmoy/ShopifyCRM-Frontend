import { computed, reactive, ref, shallowRef, watch } from 'vue';
import { countdownMark, findCountdown, type CountdownEditor } from '@/components/campaigns/countdown';
import { changedLines, withImage } from '@/components/campaigns/designCode';
import type { EmailContentForm } from '@/components/campaigns/emailContent';
import { footerOf, footerProblem, footerText, missingParts, withFooter, type FooterPart } from '@/components/campaigns/emailFooter';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { campaignService, type CampaignSettings, type CountdownConfig, type MediaItem } from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

export type CodeEditorTab = 'code' | 'ai';

interface Options {
  design: EmailDesign;
  /** The page's reactive form. */
  form: EmailContentForm;
  /** What every campaign shares; null until it is loaded. */
  settings: () => CampaignSettings | null;
  /** True when the address was changed. */
  editPostalAddress: () => Promise<boolean>;
  /** Saves a new campaign first, so the design has somewhere to go. False when that failed. */
  ensureCampaign: () => Promise<boolean>;
}

/** CodeMirror and the changed-line count work with one kind of line end. */
const lined = (html: string | null) => (html ?? '').replace(/\r\n?/g, '\n');

/**
 * The code editor window. The Code tab, the AI prompt and the preview all work
 * on one piece of code: `text`, which is the version in use until it is
 * changed. Whatever builds on unsaved code saves it first, as a version of its
 * own.
 */
export function useCodeEditor({ design, form, settings, editPostalAddress, ensureCampaign }: Options) {
  const authStore = useAuthStore();
  const isOpen = ref(false);
  /** Kept, so the window opens where it was left. */
  const tab = ref<CodeEditorTab>('code');
  const text = ref('');
  /** Lines the AI or a button changed last, counted from 0. */
  const marks = shallowRef<number[]>([]);
  /** The lines each answer of the AI changed, by version, while this page is open. */
  const answers = reactive(new Map<number, number[]>());

  const base = computed(() => lined(design.state.html));
  const busy = computed(() => !!design.active || design.working);
  const blank = computed(() => !text.value.trim());
  const dirty = computed(() => isOpen.value && text.value !== base.value);
  /** Changes that would be lost by leaving. */
  const unsaved = computed(() => dirty.value && !blank.value);
  const nextVersion = computed(() => (design.state.versions[0]?.number ?? 0) + 1);
  /** What the window shows, or else what is saved. */
  const source = computed(() => (isOpen.value ? text.value : base.value));

  /* -- Following what is saved -- */
  /** A change of our own is being saved: what comes back replaces the code. */
  let replacing = false;

  watch(() => design.state, (now, before) => {
    if (now.version_id === before.version_id && now.html === before.html) return;
    const was = lined(before.html);
    const html = lined(now.html);
    const run = before.runs.find(({ status }) => status === 'queued' || status === 'running');
    const answered = run && now.runs.some(({ id, status, version_id }) => id === run.id && status === 'completed' && version_id === now.version_id);
    // Someone else changed the design: what is typed here stays, to be saved as the next version.
    const keepsText = isOpen.value && !blank.value && text.value !== was && !replacing;
    marks.value = [];

    if (answered) {
      const lines = blank.value ? [] : changedLines(was, html);
      answers.set(now.version_id!, lines);
      if (!keepsText) marks.value = lines;
      if (!isOpen.value) {
        const number = now.versions.find(({ id }) => id === now.version_id)?.number;
        toast.success(`Version ${number} is ready`, { description: 'The AI finished while the code editor was closed.' });
      }
    }
    if (!keepsText) text.value = html;
  }, { flush: 'sync' });

  const store = async (html: string, note?: string): Promise<boolean> => {
    if (!(await ensureCampaign())) return false;
    replacing = true;
    try {
      return await design.save(html, note);
    } finally {
      replacing = false;
    }
  };

  /** Save unsaved code as a version of its own. True when there is nothing left to save. */
  const keep = async (): Promise<boolean> => !unsaved.value || store(text.value);

  /* -- The window -- */
  const show = (on?: CodeEditorTab) => {
    form.content_mode = 'template';
    if (on) tab.value = on;
    if (isOpen.value) return;
    // Emptied for a new design that is still being made: stays empty.
    if (!busy.value) text.value = base.value;
    isOpen.value = true;
  };

  /** Whatever is not saved is lost. */
  const hide = () => {
    isOpen.value = false;
    marks.value = [];
    if (!busy.value) text.value = base.value;
  };

  const save = async () => {
    if (!(await keep())) return;
    hide();
    toast.success(`Saved as version ${design.current?.number}`);
  };

  /** Go to the code of an answer, with what it changed marked. */
  const see = (versionId: number) => {
    tab.value = 'code';
    marks.value = [...(answers.get(versionId) ?? [])];
  };

  /** Typed by hand. */
  const type = (value: string) => {
    text.value = value;
    marks.value = [];
  };

  /** Take up another version. */
  const use = async (id: number) => {
    const number = unsaved.value ? nextVersion.value : null;
    if (!(await keep())) return;
    if (!(await design.use(id))) return;
    text.value = base.value;
    marks.value = [];
    if (number) toast.success(`Your changes were saved as version ${number}`, { description: 'You can go back to them in the version menu.' });
  };

  /**
   * Changed with a button. In the window it is part of the unsaved code;
   * otherwise it is saved at once.
   */
  const change = async (html: string, note: string): Promise<boolean> => {
    if (isOpen.value) {
      marks.value = blank.value ? [] : changedLines(text.value, html);
      text.value = html;
      return true;
    }
    if (!(await store(html, note))) return false;
    toast.success(note, { description: `Saved as version ${design.current?.number}.` });
    return true;
  };

  const replaceImage = async (index: number, pick: () => Promise<MediaItem | null | undefined>) => {
    const item = await pick();
    if (!item) return;
    const html = withImage(source.value, index, item);
    if (html !== source.value) await change(html, 'Image replaced');
  };

  /* -- Countdown: its settings are kept apart, and the code only says where it goes -- */
  /** Made here, so the design does not know them yet. */
  const made = new Map<string, CountdownConfig>();

  /** Change the countdown in the code (the first, or the one with this id), or add one. */
  const editCountdown = (dialog: CountdownEditor | null, id?: string) => {
    if (!source.value.trim()) {
      dialog?.edit(design.draft.countdown, {
        save: async (config) => {
          design.draft.countdown = config;
          tab.value = 'ai';
          return true;
        },
      });
      return;
    }

    const found = findCountdown(source.value, id);
    const config = found && (made.get(found.id) ?? design.state.countdowns.find((countdown) => countdown.id === found.id)?.config);
    dialog?.edit(config ?? null, {
      save: async (next) => {
        if (!(await ensureCampaign())) return false;
        try {
          // The server knows a good place for a new one.
          const { data } = await campaignService.createCountdown(design.campaignId!, next, found ? '' : source.value);
          made.set(data.id, next);
          return change(found ? source.value.replace(found.mark, countdownMark(data.id)) : lined(data.html), found ? 'Countdown changed' : 'Countdown added');
        } catch (error) {
          toast.error('Could not save the countdown', { description: errorMessage(error, 'Please try again.') });
          return false;
        }
      },
      remove: found ? () => change(source.value.replace(found.mark, ''), 'Countdown removed') : undefined,
    });
  };

  /* -- Footer -- */
  /** '' for none; null while it is not known. */
  const postalAddress = computed(() => {
    const known = settings();
    return known ? (known.postal_address ?? '') : null;
  });
  const footer = computed(() => footerOf(source.value, postalAddress.value));
  /** Null when all is well, or while there is nothing to look at. */
  const problem = computed(() => (busy.value || !source.value.trim() ? null : footerProblem(footer.value)));

  const addFooter = async (parts: FooterPart[]) => {
    const note = parts.length > 1 ? 'Footer added' : parts[0] === 'unsubscribe' ? 'Unsubscribe link added' : 'Postal address added';
    if (await change(withFooter(source.value, parts), note)) tab.value = 'code';
  };
  /** Only what is missing of it. */
  const addWholeFooter = () => {
    const parts = missingParts(footer.value);
    if (parts.length) return addFooter(parts);
    toast.info('The code already has a footer', { description: 'It has the unsubscribe link and the postal address.' });
  };
  /** For the summary: where the footer comes from, or what it lacks. */
  const footerSummary = computed(() => {
    if (form.content_mode === 'editor') return 'Added automatically';
    return base.value.trim() ? footerText(footer.value) : '';
  });
  /** Added to the question before sending, while readers would not see an address. */
  const addressWarning = () => {
    if (postalAddress.value === null) return '';
    if (form.content_mode === 'editor') return postalAddress.value ? '' : ' The footer has no postal address, which anti-spam laws require.';
    return {
      ok: '',
      unset: ' No postal address is saved yet, so the email has none. Anti-spam laws require one.',
      none: ' We did not find your postal address in the code. Anti-spam laws require one.',
    }[footer.value.address];
  };
  /** What has to be in the code before it can be sent; null when it is, or there is no code. */
  const missing = computed(() => (form.content_mode === 'template' && base.value.trim() && !footer.value.link ? 'an unsubscribe link' : null));
  /** Changing the saved address needs its own permission. */
  const canFix = computed(() => !!problem.value?.parts.length || authStore.hasPermission('campaigns.send'));
  const fix = () => (problem.value?.parts.length ? addFooter(problem.value.parts) : editPostalAddress());

  return reactive({
    isOpen, tab, text, marks, answers, busy, blank, dirty, unsaved, nextVersion, postalAddress, footer, problem, footerSummary, missing,
    ensureCampaign, show, hide, keep, save, see, type, use, change, replaceImage, editCountdown, addFooter, addWholeFooter, addressWarning, canFix, fix,
  });
}

export type CodeEditor = ReturnType<typeof useCodeEditor>;
