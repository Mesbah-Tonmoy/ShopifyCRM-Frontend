import { computed, onBeforeUnmount, reactive, ref, shallowRef } from 'vue';
import type { EmailContentForm } from '@/components/campaigns/emailContent';
import { campaignService, type CountdownConfig, type Design, type DesignRun, type DesignVersion } from '@/services/campaignService';
import echo from '@/utils/echo';
import { errorMessage } from '@/utils/errors';
import { browserTimezone } from '@/utils/timezone';
import { toast } from '@/utils/toast';

/** While a design is being made, in case the live message does not arrive. */
const POLL_MS = 5000;

export interface DesignRequest {
  prompt: string;
  media_ids: number[];
  subject: string;
  preheader: string;
  countdown: CountdownConfig | null;
}

interface Options {
  /** The email edited for new installs; null is the campaign's own. */
  sendId: number | null;
  /** The page's reactive form: gets the HTML in use, and a subject if it has none. */
  form: EmailContentForm;
  /** A new design was saved, and with it that the design is what is sent. */
  onSaved: () => void;
}

/**
 * An email's design: the conversation with the AI, the versions, and the one
 * in use. Every change is saved at once, on its own; the rest of the form
 * still waits for "Save draft".
 */
export function useEmailDesign({ sendId, form, onSaved }: Options) {
  const campaignId = ref<number | null>(null);
  const state = shallowRef<Design>({ html: null, version_id: null, versions: [], countdowns: [], runs: [] });
  const loaded = ref(false);
  const failed = ref(false);
  /** A request is on its way to the server. */
  const working = ref(false);
  /** The request being written. Here, so it survives a look at another step. */
  const draft = reactive({ prompt: '', images: [] as DesignRun['images'], countdown: null as CountdownConfig | null });
  /** The answer whose subject went into the form. */
  const filledBy = ref<number | null>(null);
  let timer: number | undefined;
  let request = 0;
  let left = false;
  /** Asked for here, so its result is news. */
  const awaited = new Set<number>();

  const active = computed(() => state.value.runs.find((run) => run.status === 'queued' || run.status === 'running') ?? null);
  const current = computed(() => state.value.versions.find((version) => version.id === state.value.version_id) ?? null);

  /** The first design comes with a subject and preview text, when there is none yet. */
  const fillSubject = (run: DesignRun, version?: DesignVersion) => {
    if (form.subject.trim() || !version?.subject) return;
    form.subject = version.subject;
    if (!form.preheader.trim()) form.preheader = version.preheader ?? '';
    filledBy.value = run.id;
  };

  const apply = (data: Design) => {
    if (loaded.value && data.version_id !== state.value.version_id) onSaved();
    state.value = data;
    loaded.value = true;
    failed.value = false;
    form.template_html = data.html ?? '';

    for (const run of data.runs) {
      if (run.status === 'queued' || run.status === 'running') {
        awaited.add(run.id);
      } else if (awaited.delete(run.id) && run.status === 'completed') {
        fillSubject(run, data.versions.find((version) => version.id === run.version_id));
      }
    }

    window.clearTimeout(timer);
    if (active.value && !left) timer = window.setTimeout(refresh, POLL_MS);
  };

  const refresh = async () => {
    if (campaignId.value === null) return;
    const mine = ++request;
    try {
      const { data } = await campaignService.design(campaignId.value, sendId);
      // An answer overtaken by a change made meanwhile is out of date.
      if (mine === request) apply(data);
    } catch {
      if (mine !== request) return;
      if (!loaded.value) failed.value = true;
      window.clearTimeout(timer);
      if (active.value && !left) timer = window.setTimeout(refresh, POLL_MS);
    }
  };

  const onRun = (run: { send_id: number | null }) => {
    if (run.send_id === sendId) refresh();
  };

  /** Start following a campaign: once it is loaded, or saved for the first time. */
  const open = (id: number) => {
    if (campaignId.value === id) return refresh();
    campaignId.value = id;
    echo.private(`campaigns.${id}`).listen('.campaign.ai-run', onRun);
    return refresh();
  };

  onBeforeUnmount(() => {
    left = true;
    window.clearTimeout(timer);
    if (campaignId.value !== null) echo.leave(`campaigns.${campaignId.value}`);
  });

  /** Run a change; false, with the reason shown, when it was refused. */
  const change = async (task: (id: number) => Promise<{ data: Design }>, failure: string): Promise<boolean> => {
    if (campaignId.value === null || working.value) return false;
    working.value = true;
    request++;
    try {
      const { data } = await task(campaignId.value);
      request++;
      apply(data);
      return true;
    } catch (error) {
      toast.error(failure, { description: errorMessage(error, 'Please try again.') });
      refresh();
      return false;
    } finally {
      working.value = false;
    }
  };

  const generate = (input: DesignRequest) => change((id) => campaignService.generateDesign(id, sendId, { ...input, timezone: browserTimezone }), 'Could not start the design');
  const stop = () => change((id) => campaignService.stopDesign(id, active.value!.id), 'Could not stop it');
  const save = (html: string, note?: string) => change((id) => campaignService.saveDesignVersion(id, sendId, html, note), 'Could not save the HTML');
  const use = (versionId: number) => change((id) => campaignService.useDesignVersion(id, sendId, versionId), 'Could not switch the version');

  /** Put a countdown in the design, or these settings in place of the one that is there. */
  const placeCountdown = (config: CountdownConfig, replace?: string) => change(async (id) => {
    const { data } = await campaignService.createCountdown(id, config, state.value.html ?? '', replace);
    return campaignService.saveDesignVersion(id, sendId, data.html, replace ? 'Countdown changed' : 'Countdown added');
  }, 'Could not save the countdown');

  return reactive({ campaignId, state, loaded, failed, working, active, current, draft, filledBy, open, refresh, generate, stop, save, use, placeCountdown });
}

export type EmailDesign = ReturnType<typeof useEmailDesign>;
