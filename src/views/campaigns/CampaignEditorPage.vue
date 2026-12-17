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
          <FieldGroup>
            <Field :data-invalid="!!errors.name || undefined">
              <FieldLabel for="campaign-name">Campaign name</FieldLabel>
              <Input id="campaign-name" v-model="form.name" maxlength="160" placeholder="e.g. Winter upgrade offer" :aria-invalid="!!errors.name" />
              <FieldDescription>Only your team sees this.</FieldDescription>
              <FieldError v-if="errors.name">{{ errors.name }}</FieldError>
            </Field>

            <Field :data-invalid="!!errors.subject || undefined">
              <div class="flex items-center gap-2">
                <FieldLabel for="campaign-subject">Subject</FieldLabel>
                <span class="flex-1" />
                <VariablePicker :with-links="false" @pick="(text) => insertInto('subject', text)" />
              </div>
              <Input id="campaign-subject" v-model="form.subject" maxlength="255" placeholder="e.g. {{store_name}}, a gift for the holidays" :aria-invalid="!!errors.subject" />
              <FieldError v-if="errors.subject">{{ errors.subject }}</FieldError>
            </Field>

            <Field :data-invalid="!!errors.preheader || undefined">
              <div class="flex items-center gap-2">
                <FieldLabel for="campaign-preheader">Preview text</FieldLabel>
                <span class="text-sm text-muted-foreground">optional</span>
                <span class="flex-1" />
                <VariablePicker :with-links="false" @pick="(text) => insertInto('preheader', text)" />
              </div>
              <Input id="campaign-preheader" v-model="form.preheader" maxlength="255" placeholder="Shown after the subject in most inboxes" />
              <FieldError v-if="errors.preheader">{{ errors.preheader }}</FieldError>
            </Field>

            <Field :data-invalid="!!errors.body_html || undefined">
              <div class="flex items-center gap-2">
                <FieldLabel>Body</FieldLabel>
                <span class="flex-1" />
                <Button v-if="audienceOptions?.ai_available" variant="ghost" size="sm" @click="aiOpen = true">
                  <Sparkles />
                  Write with AI
                </Button>
                <VariablePicker @pick="(text) => bodyEditor?.insertText(text)" />
              </div>
              <RichTextEditor
                ref="bodyEditor"
                v-model="form.body_html"
                :json="initialJson"
                placeholder="Write the email. Variables like {{store_name}} are filled in for each store."
                aria-label="Body"
                :invalid="!!errors.body_html"
                :upload-image="campaignService.uploadBodyImage"
                @update:json="(json) => (form.body_json = json)"
              />
              <FieldDescription>An unsubscribe link and the footer are added to every email automatically.</FieldDescription>
              <AiDraftDialog
                v-model:open="aiOpen"
                :app-ids="form.audience.apps.map((app) => app.app_id)"
                :replaces="!!form.subject.trim() || !!form.preheader.trim() || !bodyIsEmpty"
                @apply="applyAiDraft"
              />
              <FieldError v-if="errors.body_html">{{ errors.body_html }}</FieldError>
            </Field>

            <FieldSet class="gap-3">
              <FieldLegend variant="label">Sender</FieldLegend>
              <FieldDescription>Optional. Left empty, the active email provider's sender name and reply-to are used.</FieldDescription>
              <div class="grid gap-4 sm:grid-cols-2">
                <Field :data-invalid="!!errors.from_name || undefined">
                  <FieldLabel for="campaign-from-name">From name</FieldLabel>
                  <Input id="campaign-from-name" v-model="form.from_name" maxlength="100" placeholder="e.g. The Upsell Pro team" />
                  <FieldError v-if="errors.from_name">{{ errors.from_name }}</FieldError>
                </Field>
                <Field :data-invalid="!!errors.reply_to || undefined">
                  <FieldLabel for="campaign-reply-to">Reply-to address</FieldLabel>
                  <Input id="campaign-reply-to" v-model="form.reply_to" type="email" maxlength="255" placeholder="support@example.com" />
                  <FieldError v-if="errors.reply_to">{{ errors.reply_to }}</FieldError>
                </Field>
              </div>
            </FieldSet>
          </FieldGroup>

          <StepFooter :busy="busy" :saving="busyAction === 'save'" next-label="Audience" @save="saveDraft" @next="step = 'audience'" />
        </Card>

        <aside class="flex min-w-0 flex-[1_1_22rem] flex-col gap-4 lg:sticky lg:top-0">
          <EmailPreviewFrame :html="rendered?.html ?? ''" :subject="rendered?.subject" :sample-label="sampleLabel" :loading="renderLoading" />
        </aside>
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

          <TrackingSettings v-if="form.tracking" v-model="form.tracking" :campaign-name="form.name" :body-html="form.body_html" />

          <Card class="gap-0 p-6">
            <FieldSet class="gap-3">
              <FieldLegend variant="label">Send a test</FieldLegend>
              <FieldDescription>
                Goes out now to up to five addresses, rendered for a store in the audience and marked [Test]. Nobody else gets it.
              </FieldDescription>
              <div class="flex flex-wrap gap-2">
                <Input
                  v-model="testEmails"
                  class="min-w-0 flex-[1_1_16rem]"
                  placeholder="you@example.com, teammate@example.com"
                  aria-label="Test addresses"
                  :disabled="!canSend"
                />
                <Button variant="outline" :disabled="busy || !canSend || !testEmails.trim() || !hasContent" @click="sendTest">
                  <Spinner v-if="busyAction === 'test'" />
                  <FlaskConical v-else />
                  Send test
                </Button>
              </div>
            </FieldSet>
          </Card>

          <AppAlert v-if="!canSend" tone="neutral" title="Sending needs the Campaigns Send permission">
            You can write and save this draft. Someone with permission to send can review and send it.
          </AppAlert>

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
                    {{ settings.postal_address || 'Missing. Anti-spam laws require one in the footer.' }}
                  </span>
                  <Button v-if="canSend" variant="link" size="sm" class="ml-2 h-auto p-0" @click="editPostalAddress">
                    {{ settings.postal_address ? 'Change' : 'Add address' }}
                  </Button>
                </dd>
              </div>
            </dl>
          </Card>
          <AudienceFunnel :preview="funnel" :loading="funnelLoading" :failed="funnelFailed" />
          <EmailPreviewFrame :html="rendered?.html ?? ''" :subject="rendered?.subject" :sample-label="sampleLabel" :loading="renderLoading" />
        </aside>
      </TabsContent>
    </Tabs>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, ArrowRight, CalendarClock, FlaskConical, Send, Sparkles } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppAlert from '@/components/common/AppAlert.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import RichTextEditor from '@/components/common/RichTextEditor.vue';
import AiDraftDialog from '@/components/campaigns/AiDraftDialog.vue';
import AudienceBuilder from '@/components/campaigns/AudienceBuilder.vue';
import AudienceFunnel from '@/components/campaigns/AudienceFunnel.vue';
import CampaignStatusBadge from '@/components/campaigns/CampaignStatusBadge.vue';
import EmailPreviewFrame from '@/components/campaigns/EmailPreviewFrame.vue';
import SendOptions from '@/components/campaigns/SendOptions.vue';
import TrackingSettings from '@/components/campaigns/TrackingSettings.vue';
import VariablePicker from '@/components/campaigns/VariablePicker.vue';
import { emptyAudience, plural } from '@/components/campaigns/campaignMeta';
import { goesOutText, sendNowTiming, timingProblem } from '@/components/campaigns/sendTiming';
import {
  campaignService,
  type AiDraft,
  type AudienceOptions,
  type AudiencePreview,
  type Campaign,
  type CampaignAudience,
  type CampaignInput,
  type CampaignSettings,
  type CampaignTracking,
  type RenderedEmail,
} from '@/services/campaignService';
import type { ApiError } from '@/config/api';
import { useLeaveGuard } from '@/composables/useLeaveGuard';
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

/** Save draft on the left, the next step on the right: the foot of steps 1 and 2. */
const StepFooter = defineComponent({
  props: { busy: Boolean, saving: Boolean, nextLabel: { type: String, required: true } },
  emits: ['save', 'next'],
  setup(props, { emit }) {
    return () =>
      h('div', { class: 'mt-8 flex flex-wrap items-center gap-2 border-t pt-6' }, [
        h(Button, { variant: 'outline', disabled: props.busy, onClick: () => emit('save') }, () => [
          props.saving ? h(Spinner) : null,
          'Save draft',
        ]),
        h('span', { class: 'flex-1' }),
        h(Button, { onClick: () => emit('next') }, () => [props.nextLabel, h(ArrowRight)]),
      ]);
  },
});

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

const bodyEditor = ref<InstanceType<typeof RichTextEditor> | null>(null);
const initialJson = ref<Record<string, unknown> | null>(null);
const audienceOptions = ref<AudienceOptions | null>(null);

const form = reactive({
  name: '',
  subject: '',
  preheader: '',
  from_name: '',
  reply_to: '',
  body_html: '',
  body_json: null as Record<string, unknown> | null,
  audience: emptyAudience() as CampaignAudience,
  // Null until the server says what a new campaign starts with.
  tracking: null as CampaignTracking | null,
  timing: sendNowTiming(),
});

const errors = reactive<Record<string, string>>({});

const testEmails = ref(authStore.user?.email ?? '');

/* -- Derived -- */
const bodyIsEmpty = computed(() => !form.body_html.replace(/<(?!img)[^>]*>/g, '').trim());
// A test needs only something to show; without apps it renders for a sample store.
const hasContent = computed(() => !!form.subject.trim() && !bodyIsEmpty.value);
const missing = computed(() => {
  const list: string[] = [];
  if (!form.subject.trim()) list.push('a subject');
  if (bodyIsEmpty.value) list.push('a body');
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
  { label: 'Reply-to', value: form.reply_to.trim(), empty: "The email provider's" },
  { label: 'Audience', value: audienceText.value, empty: 'No apps picked' },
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
]);

/* -- Postal address, shared by every campaign -- */
const settings = ref<CampaignSettings | null>(null);

const editPostalAddress = async () => {
  const { confirmed, value } = await confirmDialog({
    title: 'Postal address',
    description: 'It goes in the footer of every campaign from now on, including scheduled ones.',
    confirmText: 'Save address',
    input: {
      type: 'text',
      label: 'Address',
      placeholder: 'Company name, street, city, postcode, country',
      hint: 'Your registered office, or where you receive mail. One line.',
      initialValue: settings.value?.postal_address ?? '',
      validate: (text) => {
        if (!String(text).trim()) return 'Enter the address.';
        return String(text).trim().length > 255 ? 'Keep it under 255 characters.' : null;
      },
    },
  });
  if (!confirmed) return;

  try {
    const { data } = await campaignService.updateSettings({ postal_address: String(value).trim() });
    settings.value = data;
    refreshRender();
    toast.success('Postal address saved');
  } catch (error) {
    toast.error('Could not save the address', { description: errorMessage(error, 'Please try again.') });
  }
};

/** Added to the Send and Schedule questions while there is no address. */
const addressWarning = () =>
  settings.value && !settings.value.postal_address
    ? ' The footer has no postal address, which anti-spam laws require.'
    : '';

/** Insert at the cursor of a plain text field. */
const insertInto = (field: 'subject' | 'preheader', text: string) => {
  const input = document.getElementById(`campaign-${field}`) as HTMLInputElement | null;
  const value = form[field];
  const start = input?.selectionStart ?? value.length;
  const end = input?.selectionEnd ?? value.length;
  form[field] = value.slice(0, start) + text + value.slice(end);
  requestAnimationFrame(() => {
    input?.focus();
    input?.setSelectionRange(start + text.length, start + text.length);
  });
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
const rendered = ref<RenderedEmail | null>(null);
const renderLoading = ref(false);
let renderTimer: number | undefined;
let renderRequest = 0;

const sampleLabel = computed(() => {
  const sample = rendered.value?.sample;
  return sample ? `As ${sample.store_name} (${sample.email})` : 'As a sample store';
});

const refreshRender = () => {
  window.clearTimeout(renderTimer);
  renderTimer = window.setTimeout(async () => {
    const current = ++renderRequest;
    renderLoading.value = true;
    try {
      const { data } = await campaignService.preview({
        subject: form.subject,
        preheader: form.preheader || null,
        body_html: form.body_html,
        audience: form.audience,
      });
      if (current === renderRequest) rendered.value = data;
    } catch {
      // The last good preview stays; the editor itself is unaffected.
    } finally {
      if (current === renderRequest) renderLoading.value = false;
    }
  }, 600);
};

watch(() => JSON.stringify(form.audience), () => {
  refreshFunnel();
  refreshRender();
});
watch(() => [form.subject, form.preheader, form.body_html], refreshRender);
onBeforeUnmount(() => {
  window.clearTimeout(funnelTimer);
  window.clearTimeout(renderTimer);
});

/* -- Dirty tracking -- */
const snapshot = () => JSON.stringify({ ...form, body_json: null });
const saved = ref(snapshot());
const dirty = computed(() => snapshot() !== saved.value);

useLeaveGuard(dirty, {
  description: 'Your changes to this campaign will be lost.',
  skip: () => busyAction.value !== null || leaving.value,
});

/* -- Saving -- */
const payload = (): CampaignInput => ({
  name: form.name.trim(),
  subject: form.subject.trim() || null,
  preheader: form.preheader.trim() || null,
  from_name: form.from_name.trim() || null,
  reply_to: form.reply_to.trim() || null,
  body_html: form.body_html || null,
  body_json: form.body_json,
  audience: form.audience,
  tracking: form.tracking ?? undefined,
  ...form.timing,
});

const clearErrors = () => Object.keys(errors).forEach((key) => delete errors[key]);

const showErrors = (error: unknown) => {
  clearErrors();
  const apiErrors = (error as ApiError).errors;
  if (!apiErrors) return;
  for (const [key, messages] of Object.entries(apiErrors)) {
    errors[key.startsWith('audience') ? 'audience' : key] = messages[0] ?? '';
  }
  // Show the step that holds the first problem.
  step.value = errors.name || errors.subject || errors.preheader || errors.body_html || errors.from_name || errors.reply_to
    ? 'content'
    : errors.audience ? 'audience' : step.value;
};

/** Create or update; false (with errors shown) when it failed. */
const save = async (): Promise<boolean> => {
  if (!form.name.trim()) {
    clearErrors();
    errors.name = 'Give the campaign a name.';
    step.value = 'content';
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
    if (creating) await router.replace({ name: 'campaign-edit', params: { id: id.value } });
    return true;
  } catch (error) {
    showErrors(error);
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
  const emails = testEmails.value.split(/[\s,;]+/).map((email) => email.trim()).filter(Boolean);
  if (!(await save()) || id.value === null) return;
  try {
    const response = await campaignService.sendTest(id.value, emails);
    toast.success(response.message || 'Test sent');
  } catch (error) {
    toast.error('Could not send the test', { description: errorMessage(error, 'Please try again.') });
  }
});

const sendNow = async () => {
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
      + addressWarning(),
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

/* -- Write with AI -- */
const aiOpen = ref(false);

const applyAiDraft = (draft: AiDraft) => {
  const before = { subject: form.subject, preheader: form.preheader, body_html: form.body_html, body_json: form.body_json };
  form.subject = draft.subject;
  form.preheader = draft.preheader;
  form.body_html = draft.body_html;
  // The editor's saved document no longer matches; reopen from the HTML.
  form.body_json = null;
  toast.success('Draft written', {
    description: 'Check it over, especially links and facts, before sending.',
    action: {
      label: 'Undo',
      onClick: () => Object.assign(form, before),
    },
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
    description: `${question.description}It can't be edited while scheduled; unschedule it first.${addressWarning()}`,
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
  initialJson.value = data.body_json ?? null;
  form.name = data.name;
  form.subject = data.subject ?? '';
  form.preheader = data.preheader ?? '';
  form.from_name = data.from_name ?? '';
  form.reply_to = data.reply_to ?? '';
  form.body_html = data.body_html ?? '';
  form.body_json = data.body_json ?? null;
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
  campaignService.settings().then(({ data }) => {
    settings.value = data;
    if (form.tracking) return;
    // A default, not an edit: it must not count as an unsaved change.
    form.tracking = data.tracking_defaults;
    saved.value = JSON.stringify({ ...JSON.parse(saved.value), tracking: data.tracking_defaults });
  }).catch(() => {});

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
