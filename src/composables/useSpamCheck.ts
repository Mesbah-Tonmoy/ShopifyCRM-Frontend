import { computed, nextTick, onBeforeUnmount, reactive, ref, type Ref } from 'vue';
import { sentHtml, type EmailContentForm } from '@/components/campaigns/emailContent';
import { plural } from '@/components/campaigns/campaignMeta';
import type { CodeEditor } from '@/composables/useCodeEditor';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { campaignService, type CheckAction, type SpamCheckReport } from '@/services/campaignService';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

const POLL_MS = 2000;

interface Options {
  /** The email edited for new installs; null is the campaign's own. */
  sendId: number | null;
  form: EmailContentForm;
  design: EmailDesign;
  editor: CodeEditor;
  /** The page's step, to go to Content for a fix. */
  step: Ref<string>;
  aiAvailable: () => boolean | undefined;
  /** Save what is on screen, as that is what gets checked. Returns the campaign, or null when it failed. */
  save: () => Promise<number | null>;
  /** True when the address was changed. */
  editPostalAddress: () => Promise<boolean>;
}

/**
 * The spam check of the email on a page: start it, follow it, and act on what
 * it found. Its results are about the email as it was checked, so anything
 * edited since makes them out of date.
 */
export function useSpamCheck({ sendId, form, design, editor, step, aiAvailable, save, editPostalAddress }: Options) {
  const campaignId = ref<number | null>(null);
  const report = ref<SpamCheckReport | null>(null);
  /** The dialog. */
  const visible = ref(false);
  /** Saving, and asking the server to start. */
  const starting = ref(false);
  /** The email the server's answers are about. */
  const savedContent = ref('');
  /** What to do once the dialog has closed: go to a field, or open the code editor. */
  let next: (() => void) | null = null;
  let timer: number | undefined;
  let left = false;

  const content = () => JSON.stringify([form.subject, form.preheader, form.from_name, form.from_email, form.reply_to].map((text) => text.trim()).concat(form.content_mode, sentHtml(form)));

  const check = computed(() => report.value?.check ?? null);
  const active = computed(() => starting.value || check.value?.status === 'queued' || check.value?.status === 'running');
  const stale = computed(() => !!check.value && !active.value && (!check.value.is_current || savedContent.value !== content()));
  const counts = computed(() => {
    const of = (status: string) => check.value?.results.filter((result) => result.status === status).length ?? 0;
    return { bad: of('bad'), warn: of('warn'), unsure: of('unsure') };
  });

  /** "2 things to fix, 1 to look at". */
  const verdict = computed(() => {
    const { bad, warn, unsure } = counts.value;
    if (bad) return `${plural(bad, 'thing')} to fix${warn ? `, ${warn} to look at` : ''}`;
    if (warn) return `${plural(warn, 'thing')} to look at`;
    return unsure ? `${plural(unsure, 'thing')} could not be checked` : 'Nothing stands out';
  });

  /** For the summary; empty when there are no results to go by. */
  const summary = computed(() => {
    if (active.value) return 'Checking…';
    if (!check.value) return '';
    if (stale.value) return 'Out of date';
    return check.value.status === 'failed' ? 'Not finished' : verdict.value;
  });

  const apply = (data: SpamCheckReport) => {
    report.value = data;
    window.clearTimeout(timer);
    if (!left && (data.check?.status === 'queued' || data.check?.status === 'running')) timer = window.setTimeout(refresh, POLL_MS);
  };

  const refresh = async () => {
    if (campaignId.value === null) return;
    try {
      apply((await campaignService.spamCheck(campaignId.value, sendId)).data);
    } catch {
      window.clearTimeout(timer);
      if (!left && active.value) timer = window.setTimeout(refresh, POLL_MS * 2);
    }
  };

  /** Once the page has loaded the email. */
  const open = (id: number) => {
    campaignId.value = id;
    savedContent.value = content();
    return refresh();
  };

  const start = async () => {
    if (active.value) return;
    starting.value = true;
    window.clearTimeout(timer);
    try {
      const id = await save();
      if (id === null) {
        visible.value = false;
        return;
      }
      campaignId.value = id;
      savedContent.value = content();
      apply((await campaignService.startSpamCheck(id, sendId)).data);
      visible.value = true;
    } catch (error) {
      toast.error('Could not start the spam check', { description: errorMessage(error, 'Please try again.') });
    } finally {
      starting.value = false;
    }
  };

  const show = (value = true) => {
    visible.value = value;
  };

  /** Whether the AI can be asked to change the email. */
  const askAi = computed(() => form.content_mode === 'template' && !!aiAvailable());

  /** Go to the Content step, and on from there. */
  const leaveFor = (then: () => void) => {
    next = then;
    visible.value = false;
    step.value = 'content';
  };
  const edit = (field: string) => leaveFor(() => {
    const element = document.querySelector<HTMLElement>(field);
    element?.scrollIntoView({ block: 'center' });
    element?.focus({ preventScroll: true });
  });

  /** The dialog has closed. True when the cursor goes somewhere of our own choice. */
  const closed = (): boolean => {
    if (!next) return false;
    nextTick(next);
    next = null;
    return true;
  };

  /** Do what the button under a finding says. */
  const act = async (action: CheckAction) => {
    if (action.type === 'postal_address') {
      if (await editPostalAddress()) await start();
    } else if (action.type === 'footer') {
      await editor.addFooter([action.part]);
      if (editor.problem?.parts.includes(action.part)) return;
      await start();
    } else if (action.type === 'reply_to') {
      form.reply_to = action.value;
      await start();
    } else if (action.type !== 'link') {
      if (askAi.value) {
        design.draft.prompt = [design.draft.prompt.trim(), action.prompt].filter(Boolean).join('\n\n');
        leaveFor(() => editor.show('ai'));
      } else if (action.type === 'edit' && form.content_mode === 'template') {
        leaveFor(() => editor.show('code'));
      } else {
        edit(action.type === 'subject' ? '#campaign-subject' : '[aria-label="Body"]');
      }
    }
  };

  onBeforeUnmount(() => {
    left = true;
    window.clearTimeout(timer);
  });

  return reactive({ report, check, visible, active, stale, counts, verdict, summary, askAi, open, refresh, start, show, act, closed });
}

export type SpamCheckState = ReturnType<typeof useSpamCheck>;
