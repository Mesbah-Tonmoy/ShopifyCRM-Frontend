<template>
  <div class="mx-auto max-w-6xl">
    <Button variant="ghost" class="-ml-3 mb-2 text-muted-foreground" @click="router.push({ name: 'campaigns' })">
      <ArrowLeft />
      Campaigns
    </Button>

    <PageHeader :title="isNew ? 'New campaign' : form.name.trim() || 'Edit campaign'">
      <template #actions>
        <CampaignStatusBadge v-if="!loading" status="draft" />
      </template>
    </PageHeader>

    <div v-if="loading" class="flex justify-center py-20"><Spinner class="size-6" /></div>

    <Tabs v-else v-model="step" class="gap-6">
      <TabsList>
        <TabsTrigger v-for="(item, index) in STEPS" :key="item.value" :value="item.value">
          <span class="tabular-nums text-muted-foreground">{{ index + 1 }}</span>
          {{ item.label }}
        </TabsTrigger>
      </TabsList>

      <!-- 1. Content -->
      <TabsContent value="content" class="flex flex-wrap items-start gap-6">
        <Card class="min-w-0 flex-[999_1_32rem] gap-0 p-6">
          <EmailContentFields
            :model-value="form"
            :errors="errors"
            :design="design"
            :editor="editor"
            :has-campaign="!isNew"
            :default-from="settings?.from_email"
          >
            <Field :data-invalid="!!errors.name || undefined">
              <FieldLabel for="campaign-name">Campaign name</FieldLabel>
              <Input id="campaign-name" v-model="form.name" maxlength="160" placeholder="e.g. Winter upgrade offer" :aria-invalid="!!errors.name" />
              <FieldDescription>Only your team sees this.</FieldDescription>
              <FieldError v-if="errors.name">{{ errors.name }}</FieldError>
            </Field>

          </EmailContentFields>

          <StepFooter :busy="busy" :saving="busyAction === 'save'" next-label="Audience" @save="saveDraft" @next="step = 'audience'" />
        </Card>

        <EmailContentAside
          :design="design"
          :editor="editor"
          :content="form"
          :html="renderedHtml"
          :subject="rendered?.subject"
          :sample-label="sampleLabel"
          :loading="renderLoading"
        />
      </TabsContent>

      <!-- 2. Audience -->
      <TabsContent value="audience" class="flex flex-wrap items-start gap-6">
        <Card class="min-w-0 flex-[999_1_32rem] gap-0 p-6">
          <AudienceBuilder v-model="form.audience" :options="audienceOptions" :error="errors.audience" />
          <StepFooter :busy="busy" :saving="busyAction === 'save'" next-label="Review" @save="saveDraft" @next="step = 'review'" />
        </Card>

        <aside class="flex min-w-0 flex-[1_1_20rem] flex-col gap-4 lg:sticky lg:top-0">
          <AudienceFunnel :preview="funnel" :loading="funnelLoading" :failed="funnelFailed" show-sample />
        </aside>
      </TabsContent>

      <!-- 3. Review & send -->
      <TabsContent value="review" class="flex flex-wrap items-start gap-6">
        <div class="flex min-w-0 flex-[999_1_32rem] flex-col gap-6">
          <SendOptions v-model="form.timing" :audience="form.audience" />

          <AppAlert v-if="countdownWarning" tone="warning">{{ countdownWarning }}</AppAlert>

          <TrackingSettings v-if="form.tracking" v-model="form.tracking" :campaign-name="form.name" :body-html="sentHtml(form)" />

          <SpamCheckCard :spam="spam" :disabled="busy || !!missingBody(form)" />

          <NewInstallsCard v-model="form.new_installs" :audience="form.audience" :error="errors.new_installs" :countdown-ends="countdownEnds && { on: countdownEnds.config.date, at: countdownEnds.ends_at }" />

          <SendTestCard v-model="testEmails" :can-send="canSend" :sending="busyAction === 'test'" :disabled="busy || !hasContent" @send="sendTest" />

          <AppAlert v-if="!canSend" tone="neutral" title="Sending needs the Campaigns Send permission">
            You can write and save this draft. Someone with permission to send can review and send it.
          </AppAlert>

          <FooterAlert v-if="form.content_mode === 'template'" :editor="editor" @open="openCode" />

          <div class="flex flex-wrap items-center gap-2">
            <Button variant="outline" :disabled="busy" @click="saveDraft">
              <Spinner v-if="busyAction === 'save'" />
              Save draft
            </Button>
            <span class="flex-1" />
            <span v-if="missing.length" class="text-sm text-muted-foreground">To send, add {{ missing.join(' and ') }}.</span>
            <Button v-if="canSend && form.timing.send_mode === 'now'" :disabled="busy || missing.length > 0" @click="sendNow">
              <Spinner v-if="busyAction === 'send'" />
              <Send v-else />
              Send now…
            </Button>
            <Button v-else-if="canSend" :disabled="busy || missing.length > 0" @click="schedule">
              <Spinner v-if="busyAction === 'schedule'" />
              <CalendarClock v-else />
              Schedule…
            </Button>
          </div>
        </div>

        <aside class="flex min-w-0 flex-[1_1_20rem] flex-col gap-4">
          <Card class="gap-0 px-5 py-4 text-sm">
            <h2 class="pb-3 font-heading font-semibold">Campaign summary</h2>
            <dl class="flex flex-col">
              <div v-for="row in summary" :key="row.label" class="flex justify-between gap-6 border-t py-3">
                <dt class="shrink-0 text-muted-foreground">{{ row.label }}</dt>
                <dd :class="cn('min-w-0 text-right break-words', !row.value && 'text-muted-foreground')">{{ row.value || row.empty }}</dd>
              </div>
              <div v-if="settings" class="flex justify-between gap-6 border-t pt-3">
                <dt class="shrink-0 text-muted-foreground">Postal address</dt>
                <dd class="min-w-0 text-right break-words">
                  <span :class="cn(!settings.postal_address && 'text-destructive')">
                    {{ settings.postal_address || 'Missing. Anti-spam laws require one.' }}
                  </span>
                  <Button v-if="canSend" variant="link" size="sm" class="ml-2 h-auto p-0" @click="changePostalAddress">
                    {{ settings.postal_address ? 'Change' : 'Add address' }}
                  </Button>
                </dd>
              </div>
            </dl>
          </Card>
          <AudienceFunnel :preview="funnel" :loading="funnelLoading" :failed="funnelFailed" />
          <EmailPreviewFrame :html="renderedHtml" :subject="rendered?.subject" :sample-label="sampleLabel" :loading="renderLoading" />
        </aside>
      </TabsContent>
    </Tabs>

    <SpamCheckDialog :spam="spam" />
    <CodeEditorDialog :editor="editor" :design="design" :content="form" :audience="form.audience" :ai-available="audienceOptions?.ai_available" :has-campaign="!isNew" />
  </div>
</template>

<script setup lang="ts">
import { capitalize, computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, CalendarClock, Send } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppAlert from '@/components/common/AppAlert.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import AudienceBuilder from '@/components/campaigns/AudienceBuilder.vue';
import AudienceFunnel from '@/components/campaigns/AudienceFunnel.vue';
import CampaignStatusBadge from '@/components/campaigns/CampaignStatusBadge.vue';
import CodeEditorDialog from '@/components/campaigns/CodeEditorDialog.vue';
import EmailContentAside from '@/components/campaigns/EmailContentAside.vue';
import EmailContentFields from '@/components/campaigns/EmailContentFields.vue';
import EmailPreviewFrame from '@/components/campaigns/EmailPreviewFrame.vue';
import FooterAlert from '@/components/campaigns/FooterAlert.vue';
import NewInstallsCard from '@/components/campaigns/NewInstallsCard.vue';
import SendOptions from '@/components/campaigns/SendOptions.vue';
import SendTestCard from '@/components/campaigns/SendTestCard.vue';
import SpamCheckCard from '@/components/campaigns/SpamCheckCard.vue';
import SpamCheckDialog from '@/components/campaigns/SpamCheckDialog.vue';
import StepFooter from '@/components/campaigns/StepFooter.vue';
import TrackingSettings from '@/components/campaigns/TrackingSettings.vue';
import { emptyAudience, plural } from '@/components/campaigns/campaignMeta';
import { contentErrorFields, contentPayload, contentSnapshot, emptyContent, missingBody, parseEmails, sentHtml, toContentForm, withDesignSaved } from '@/components/campaigns/emailContent';
import { afterInstalling, newInstallsIncomplete, newInstallsProblem, untilText } from '@/components/campaigns/newInstalls';
import { goesOutText, sendNowTiming, timingProblem } from '@/components/campaigns/sendTiming';
import {
  campaignService,
  type AudienceOptions,
  type AudiencePreview,
  type Campaign,
  type CampaignAudience,
  type CampaignInput,
  type CampaignTracking,
  type NewInstallSettings,
} from '@/services/campaignService';
import { countdownTooEarly } from '@/components/campaigns/countdown';
import { useCampaignSettings } from '@/composables/useCampaignSettings';
import { useCodeEditor } from '@/composables/useCodeEditor';
import { useEmailDesign } from '@/composables/useEmailDesign';
import { useEmailPreview } from '@/composables/useEmailPreview';
import { useFormErrors } from '@/composables/useFormErrors';
import { useLeaveGuard } from '@/composables/useLeaveGuard';
import { useSpamCheck } from '@/composables/useSpamCheck';
import { useAuthStore } from '@/stores/auth';
import { confirmDialog } from '@/utils/confirm';
import { formatDateTime } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { browserTimezone, formatLocal } from '@/utils/timezone';
import { toast } from '@/utils/toast';

const STEPS = [
  { value: 'content', label: 'Content' },
  { value: 'audience', label: 'Audience' },
  { value: 'review', label: 'Review & send' },
] as const;

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const canSend = computed(() => authStore.hasPermission('campaigns.send'));

// The route is /campaigns/new/edit until the first save.
const id = ref<number | null>(route.params.id && route.params.id !== 'new' ? Number(route.params.id) : null);
const isNew = computed(() => id.value === null);
const loading = ref(!isNew.value);
const step = ref<string>('content');
const busyAction = ref<'save' | 'test' | 'send' | 'schedule' | null>(null);
const busy = computed(() => busyAction.value !== null);
const leaving = ref(false);

const audienceOptions = ref<AudienceOptions | null>(null);

const form = reactive({
  name: '',
  ...emptyContent(),
  audience: emptyAudience() as CampaignAudience,
  // Null until the server says what a new campaign starts with.
  tracking: null as CampaignTracking | null,
  timing: sendNowTiming(),
  new_installs: null as NewInstallSettings | null,
});

const { errors, clearErrors, showErrors } = useFormErrors({
  name: () => form.name,
  ...contentErrorFields(form),
  audience: () => form.audience,
  new_installs: () => form.new_installs,
});

const testEmails = ref(authStore.user?.email ?? '');

/* -- Derived -- */
// A test needs only something to show; without apps it renders for a sample store.
const hasContent = computed(() => !!form.subject.trim() && !missingBody(form));
const missing = computed(() => {
  const list: string[] = [];
  if (!form.subject.trim()) list.push('a subject');
  const body = missingBody(form);
  if (body) list.push(body);
  if (editor.missing) list.push(editor.missing);
  if (form.audience.apps.length === 0) list.push('at least one app');
  return list;
});

const appName = (appId: number) => audienceOptions.value?.apps.find((app) => app.id === appId)?.app_name ?? `App #${appId}`;

const audienceText = computed(() => {
  const audience = form.audience;
  if (!audience.apps.length) return '';
  const apps = audience.apps.map((entry) => {
    const narrowed = [
      entry.plan_names.length ? entry.plan_names.join(', ') : '',
      entry.plan_status.length ? `status ${entry.plan_status.join('/')}` : '',
      entry.has_trial === null ? '' : entry.has_trial ? 'on a trial' : 'not on a trial',
    ].filter(Boolean);
    return narrowed.length ? `${appName(entry.app_id)} (${narrowed.join('; ')})` : appName(entry.app_id);
  });
  const global = [
    audience.active_only ? 'installed stores only' : 'including uninstalled stores',
    audience.shopify_plans.length ? `Shopify plan ${audience.shopify_plans.join(', ')}` : '',
    audience.installed_from || audience.installed_to
      ? `installed ${audience.installed_from ?? '…'} to ${audience.installed_to ?? 'today'}`
      : '',
  ].filter(Boolean);
  return `${apps.join(' or ')}; ${global.join(', ')}`;
});

const summary = computed(() => [
  { label: 'Subject', value: form.subject.trim(), empty: 'Not set' },
  { label: 'Preview text', value: form.preheader.trim(), empty: 'None' },
  { label: 'From name', value: form.from_name.trim(), empty: "The email provider's" },
  { label: 'From email', value: form.from_email.trim() || settings.value?.from_email || '', empty: "The email provider's" },
  { label: 'Reply-to', value: form.reply_to.trim(), empty: "The email provider's" },
  { label: 'Audience', value: audienceText.value, empty: 'No apps picked' },
  {
    label: 'Content',
    value: form.content_mode === 'editor' ? 'Manual editor' : design.current ? `Code editor, version ${design.current.number}` : '',
    empty: 'Code editor, no design yet',
  },
  { label: 'Footer', value: editor.footerSummary, empty: 'None yet' },
  {
    label: 'Goes out',
    value: form.timing.send_mode === 'now' ? 'Right away' : timingProblem(form.timing) ? '' : goesOutText(form.timing),
    empty: 'No time set',
  },
  {
    label: 'Recipients',
    value: funnel.value ? plural(funnel.value.will_receive, 'store') : '',
    empty: funnelFailed.value ? 'Could not count' : 'Counting…',
  },
  {
    label: 'New installs',
    value: form.new_installs && !newInstallsProblem(form.new_installs) ? capitalize(afterInstalling(form.new_installs) + untilText(form.new_installs)) : '',
    empty: form.new_installs ? 'Not set' : 'Not included',
  },
  { label: 'Spam check', value: spam.summary, empty: 'Not checked' },
]);

/* -- Postal address, shared by every campaign -- */
const { settings, load: loadSettings, editPostalAddress } = useCampaignSettings();

const changePostalAddress = async (): Promise<boolean> => {
  if (!(await editPostalAddress())) return false;
  refreshRender();
  // It was checked with the old one.
  await spam.refresh();
  return true;
};

/* -- Audience counter -- */
const funnel = ref<AudiencePreview | null>(null);
const funnelLoading = ref(false);
const funnelFailed = ref(false);
let funnelTimer: number | undefined;
let funnelRequest = 0;

/** Count now; null when it failed. A newer request wins over an older one. */
const fetchFunnel = async (): Promise<AudiencePreview | null> => {
  const current = ++funnelRequest;
  funnelLoading.value = true;
  try {
    const { data } = await campaignService.audiencePreview(form.audience);
    if (current === funnelRequest) {
      funnel.value = data;
      funnelFailed.value = false;
    }
    return data;
  } catch {
    if (current === funnelRequest) funnelFailed.value = true;
    return null;
  } finally {
    if (current === funnelRequest) funnelLoading.value = false;
  }
};

const refreshFunnel = () => {
  window.clearTimeout(funnelTimer);
  funnelTimer = window.setTimeout(fetchFunnel, 400);
};

/* -- Rendered preview (server-side, exactly as sent) -- */
const { rendered, html: renderedHtml, loading: renderLoading, sampleLabel, refresh: refreshRender } = useEmailPreview(() => form);

watch(() => JSON.stringify(form.audience), refreshFunnel);
onBeforeUnmount(() => window.clearTimeout(funnelTimer));

/* -- Dirty tracking -- */
const snapshot = () => contentSnapshot(form);
const saved = ref(snapshot());
const dirty = computed(() => snapshot() !== saved.value);

useLeaveGuard(computed(() => dirty.value || editor.unsaved), {
  description: 'Your changes to this campaign will be lost.',
  skip: () => busyAction.value !== null || leaving.value,
});

/* -- The design (code editor), saved on its own at every step -- */
const design = useEmailDesign({ sendId: null, form, onSaved: () => (saved.value = withDesignSaved(saved.value)) });
const editor = useCodeEditor({
  design,
  form,
  settings: () => settings.value,
  editPostalAddress: () => changePostalAddress(),
  ensureCampaign: () => saveNew(),
});
const openCode = () => {
  step.value = 'content';
  editor.show('code');
};

/** The one in the email that is sent. */
const countdownEnds = computed(() => (form.content_mode === 'template' ? (design.state.countdowns[0] ?? null) : null));
const countdownWarning = computed(() => countdownTooEarly(countdownEnds.value?.ends_at, form.timing));

/* -- Spam check, of the email as it is saved -- */
const spam = useSpamCheck({
  sendId: null,
  form,
  design,
  editor,
  step,
  aiAvailable: () => audienceOptions.value?.ai_available,
  save: async () => {
    let done = false;
    await run('save', async () => {
      done = await save();
    });
    return done ? id.value : null;
  },
  editPostalAddress: () => changePostalAddress(),
});

/** The first design needs a campaign to belong to. */
const saveNew = async (): Promise<boolean> => {
  if (!isNew.value) return true;
  form.name = form.name.trim() || 'Untitled campaign';
  let done = false;
  await run('save', async () => {
    done = await save();
  });
  return done;
};

/* -- Saving -- */
const payload = (): CampaignInput => ({
  name: form.name.trim(),
  ...contentPayload(form),
  audience: form.audience,
  tracking: form.tracking ?? undefined,
  new_installs: form.new_installs,
  ...form.timing,
});

/** Open the step that holds the first problem. */
const openErrorStep = () => {
  step.value = errors.name || errors.subject || errors.preheader || errors.body_html || errors.from_name || errors.from_email || errors.reply_to
    ? 'content'
    : errors.audience ? 'audience' : errors.new_installs ? 'review' : step.value;
};

/** Create or update; false (with errors shown) when it failed. */
const save = async (): Promise<boolean> => {
  if (!form.name.trim()) {
    clearErrors();
    errors.name = 'Give the campaign a name.';
    step.value = 'content';
    return false;
  }
  if (form.new_installs && newInstallsIncomplete(form.new_installs)) {
    step.value = 'review';
    toast.error(newInstallsProblem(form.new_installs)!);
    return false;
  }

  try {
    const creating = id.value === null;
    const response = creating
      ? await campaignService.create(payload())
      : await campaignService.update(id.value!, payload());
    clearErrors();
    id.value = response.data.id;
    saved.value = snapshot();
    if (creating) {
      await router.replace({ name: 'campaign-edit', params: { id: id.value } });
      await design.open(id.value);
    }
    return true;
  } catch (error) {
    showErrors(error);
    openErrorStep();
    toast.error('Could not save', { description: errorMessage(error, 'Please check the form.') });
    return false;
  }
};

const run = async (action: 'save' | 'test' | 'send' | 'schedule', task: () => Promise<void>) => {
  busyAction.value = action;
  try {
    await task();
  } finally {
    busyAction.value = null;
  }
};

const saveDraft = () => run('save', async () => {
  if (await save()) toast.success('Draft saved', { description: 'Nothing has been sent.' });
});

const sendTest = () => run('test', async () => {
  const emails = parseEmails(testEmails.value);
  if (!(await save()) || id.value === null) return;
  try {
    const response = await campaignService.sendTest(id.value, emails);
    toast.success(response.message || 'Test sent');
  } catch (error) {
    toast.error('Could not send the test', { description: errorMessage(error, 'Please try again.') });
  }
});

/** Checked on click, not only while typing: a day may have passed since. */
const newInstallsBlocked = (): boolean => {
  const problem = form.new_installs && newInstallsProblem(form.new_installs);
  if (problem) toast.error('New installs', { description: problem });
  return !!problem;
};

/** Added to the Send and Schedule questions. */
const newInstallsText = () =>
  form.new_installs ? ` After that, each new store gets it ${afterInstalling(form.new_installs)}${untilText(form.new_installs)}.` : '';

const sendNow = async () => {
  if (newInstallsBlocked()) return;
  window.clearTimeout(funnelTimer);
  const counted = await fetchFunnel();
  if (!counted) {
    toast.error('Could not count the audience', { description: 'Please try again.' });
    return;
  }
  if (counted.will_receive === 0) {
    toast.error('No one in this audience can receive the email.');
    return;
  }

  const { confirmed } = await confirmDialog({
    title: `Send to ${plural(counted.will_receive, 'store')}?`,
    description:
      `“${form.subject.trim()}” goes out now to ${plural(counted.will_receive, 'email address', 'email addresses')}, in the background. `
      + 'You can pause or cancel it while it sends, but emails already sent cannot be taken back.'
      + newInstallsText()
      + editor.addressWarning(),
    confirmText: `Send to ${plural(counted.will_receive, 'store')}`,
  });
  if (!confirmed) return;

  await run('send', async () => {
    if (!(await save()) || id.value === null) return;
    try {
      const response = await campaignService.send(id.value);
      toast.success(response.message || 'Sending started');
      leaving.value = true;
      router.push({ name: 'campaign-detail', params: { id: id.value } });
    } catch (error) {
      toast.error('Could not send', { description: errorMessage(error, 'Please try again.') });
    }
  });
};

/* -- Send later, or by time zone -- */
/**
 * Asked in the app-wide dialog, like Send now: a dialog owned by this page
 * would still be closing when the page navigates away, and unmounting it
 * mid-animation could leave the next page blank.
 */
const schedule = async () => {
  // Checked on click, not only while typing: time has passed since.
  const problem = timingProblem(form.timing);
  if (problem) {
    toast.error(problem);
    return;
  }
  if (newInstallsBlocked()) return;

  window.clearTimeout(funnelTimer);
  const counted = await fetchFunnel();
  if (!counted) {
    toast.error('Could not count the audience', { description: 'Please try again.' });
    return;
  }
  if (counted.will_receive === 0) {
    toast.error('No one in this audience can receive the email.');
    return;
  }

  const question = form.timing.send_mode === 'timezones'
    ? await timezoneQuestion()
    : {
        title: 'Schedule this campaign?',
        description: `It goes out ${goesOutText(form.timing)}, to whoever is in the audience then (now ${plural(counted.will_receive, 'store')}). `,
      };
  if (!question) return;

  const { confirmed } = await confirmDialog({
    title: question.title,
    description: `${question.description}It can't be edited while scheduled; unschedule it first.${newInstallsText()}${editor.addressWarning()}`,
    confirmText: 'Schedule',
  });
  if (!confirmed) return;

  await run('schedule', async () => {
    if (!(await save()) || id.value === null) return;
    try {
      const response = await campaignService.schedule(id.value, form.timing);
      toast.success(response.message || 'Scheduled');
      leaving.value = true;
      router.push({ name: 'campaign-detail', params: { id: id.value } });
    } catch (error) {
      toast.error('Could not schedule it', { description: errorMessage(error, 'Please try again.') });
    }
  });
};

/** Counted again for the question; null (with the reason shown) when there is nothing to ask. */
const timezoneQuestion = async (): Promise<{ title: string; description: string } | null> => {
  try {
    const { data } = await campaignService.timezonePreview({
      audience: form.audience,
      local_send_at: form.timing.local_send_at!,
      fallback_timezone: form.timing.fallback_timezone,
    });
    const first = data.zones[0];
    const last = data.zones[data.zones.length - 1];
    if (!first || !last) {
      toast.error('None of these stores has a known time zone.', { description: 'Pick a time zone for them.' });
      return null;
    }
    const stores = data.zones.reduce((sum, zone) => sum + zone.stores, 0);
    const hours = Math.round((new Date(last.at).getTime() - new Date(first.at).getTime()) / 3_600_000);
    return {
      title: `Schedule for ${plural(stores, 'store')} by time zone?`,
      description: `Each store gets it ${formatLocal(form.timing.local_send_at!)}, its own time. The first leaves ${formatDateTime(first.at)} your time`
        + `${hours ? ` and the last about ${plural(hours, 'hour')} later` : ''}. `,
    };
  } catch (error) {
    toast.error('Could not work out the time zones', { description: errorMessage(error, 'Please try again.') });
    return null;
  }
};

/* -- Loading -- */
const fill = (data: Campaign) => {
  form.name = data.name;
  Object.assign(form, toContentForm(data));
  form.new_installs = data.new_installs;
  form.audience = { ...emptyAudience(), ...(data.audience ?? {}) };
  form.tracking = data.tracking ?? form.tracking;
  form.timing = data.send_mode === 'now'
    ? sendNowTiming()
    : {
        send_mode: data.send_mode,
        local_send_at: data.local_send_at,
        schedule_timezone: data.schedule_timezone ?? browserTimezone,
        fallback_timezone: data.fallback_timezone,
      };
  saved.value = snapshot();
};

onMounted(async () => {
  campaignService.audienceOptions().then(({ data }) => (audienceOptions.value = data)).catch(() => {
    toast.error('Could not load the apps and plans');
  });
  // Only the Review step shows these; without them the row and the card are left out.
  loadSettings().then((data) => {
    if (!data || form.tracking) return;
    // A default, not an edit: it must not count as an unsaved change.
    form.tracking = data.tracking_defaults;
    saved.value = JSON.stringify({ ...JSON.parse(saved.value), tracking: data.tracking_defaults });
  });

  if (id.value !== null) {
    try {
      const { data } = await campaignService.get(id.value);
      if (data.status !== 'draft') {
        // Sent (or sending): only the detail page applies now.
        leaving.value = true;
        router.replace({ name: 'campaign-detail', params: { id: data.id } });
        return;
      }
      fill(data);
      design.open(data.id);
      spam.open(data.id);
    } catch (error) {
      toast.error('Could not load the campaign', { description: errorMessage(error, 'It may have been deleted.') });
      leaving.value = true;
      router.replace({ name: 'campaigns' });
      return;
    } finally {
      loading.value = false;
    }
  }

  refreshFunnel();
  refreshRender();
});
</script>
