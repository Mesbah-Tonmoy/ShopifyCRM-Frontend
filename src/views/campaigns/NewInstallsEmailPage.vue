<template>
  <div class="mx-auto max-w-6xl">
    <Button variant="ghost" class="-ml-3 mb-2 max-w-full text-muted-foreground" @click="router.push(campaignRoute)">
      <ArrowLeft />
      <span class="truncate">{{ draft?.campaign.name ?? 'Campaign' }}</span>
    </Button>

    <PageHeader title="Email for new installs">
      <template v-if="draft" #actions>
        <StatusBadge :tone="edited ? 'info' : 'neutral'">{{ edited ? 'Edited' : 'Not changed yet' }}</StatusBadge>
        <Button variant="outline" :disabled="busy" @click="discard">
          <Trash2 />
          Discard
        </Button>
      </template>
    </PageHeader>

    <div v-if="!draft" class="flex justify-center py-20"><Spinner class="size-6" /></div>

    <template v-else>
      <AppAlert tone="info" class="mb-6">
        You are editing the email for the {{ plural(draft.joined, 'store') }} that installed since {{ formatDateTime(draft.since) }}. The email the first
        {{ plural(draft.first_stores, 'store') }} got does not change.
        <Button variant="link" size="sm" class="ml-1 h-auto p-0 text-current underline" @click="viewing = draft.first_version_id">View first email</Button>
      </AppAlert>

      <Tabs v-model="step" class="gap-6">
        <TabsList>
          <TabsTrigger v-for="(item, index) in STEPS" :key="item.value" :value="item.value">
            <span class="tabular-nums text-muted-foreground">{{ index + 1 }}</span>
            {{ item.label }}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="content" class="flex flex-wrap items-start gap-6">
          <Card class="min-w-0 flex-[999_1_32rem] gap-0 p-6">
            <EmailContentFields
              :model-value="form"
              :errors="errors"
              :design="design"
              :editor="editor"
              has-campaign
              :default-from="settings?.from_email"
            />
            <StepFooter :busy="busy" :saving="busyAction === 'save'" next-label="Review" @save="saveDraft" @next="step = 'review'" />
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

        <TabsContent value="review" class="flex flex-wrap items-start gap-6">
          <div class="flex min-w-0 flex-[999_1_32rem] flex-col gap-6">
            <Card class="flex-row items-center gap-4 p-6">
              <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><Store class="size-4" /></span>
              <div class="min-w-0 text-sm">
                <h2 class="font-heading text-base font-medium">
                  {{ draft.joined ? `Goes to ${plural(draft.joined, 'new store')}, right away` : 'No new store is waiting' }}
                </h2>
                <p class="mt-1 text-muted-foreground">
                  They installed since {{ formatDateTime(draft.since) }}, match the campaign's audience and have not received it.
                </p>
              </div>
            </Card>

            <AppAlert v-if="countdownWarning" tone="warning">{{ countdownWarning }}</AppAlert>

            <SpamCheckCard :spam="spam" :disabled="busy || !!missingBody(form)" />

            <SendTestCard v-model="testEmails" :can-send="canSend" :sending="busyAction === 'test'" :disabled="busy || !hasContent" @send="sendTest" />

            <AppAlert v-if="!canSend" tone="neutral" title="Sending needs the Campaigns Send permission">
              You can write and save this email. Someone with permission to send can review and send it.
            </AppAlert>

            <FooterAlert v-if="form.content_mode === 'template'" :editor="editor" @open="openCode" />

            <div class="flex flex-wrap items-center gap-2">
              <Button variant="outline" :disabled="busy" @click="saveDraft">
                <Spinner v-if="busyAction === 'save'" />
                Save draft
              </Button>
              <span class="flex-1" />
              <span v-if="missing.length" class="text-sm text-muted-foreground">To send, add {{ missing.join(' and ') }}.</span>
              <Button v-if="canSend" :disabled="busy || missing.length > 0 || !draft.joined" @click="send">
                <Spinner v-if="busyAction === 'send'" />
                <Send v-else />
                Send to {{ plural(draft.joined, 'store') }}…
              </Button>
            </div>
          </div>

          <aside class="flex min-w-0 flex-[1_1_20rem] flex-col gap-4">
            <Card class="gap-0 px-5 py-4 text-sm">
              <h2 class="pb-3 font-heading font-semibold">Summary</h2>
              <dl class="flex flex-col">
                <div v-for="row in summary" :key="row.label" class="flex justify-between gap-6 border-t py-3 last:pb-0">
                  <dt class="shrink-0 text-muted-foreground">{{ row.label }}</dt>
                  <dd :class="cn('min-w-0 text-right break-words', !row.value && 'text-muted-foreground')">{{ row.value || row.empty }}</dd>
                </div>
              </dl>
            </Card>
            <EmailPreviewFrame :html="renderedHtml" :subject="rendered?.subject" :sample-label="sampleLabel" :loading="renderLoading" />
          </aside>
        </TabsContent>
      </Tabs>

      <SpamCheckDialog :spam="spam" />
      <CodeEditorDialog :editor="editor" :design="design" :content="form" :audience="draft.campaign.audience" :ai-available="aiAvailable" has-campaign />
      <SentEmailDialog v-model="viewing" :campaign-id="campaignId" note="The email the first stores got" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Send, Store, Trash2 } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppAlert from '@/components/common/AppAlert.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import CodeEditorDialog from '@/components/campaigns/CodeEditorDialog.vue';
import EmailContentAside from '@/components/campaigns/EmailContentAside.vue';
import EmailContentFields from '@/components/campaigns/EmailContentFields.vue';
import EmailPreviewFrame from '@/components/campaigns/EmailPreviewFrame.vue';
import FooterAlert from '@/components/campaigns/FooterAlert.vue';
import SendTestCard from '@/components/campaigns/SendTestCard.vue';
import SentEmailDialog from '@/components/campaigns/SentEmailDialog.vue';
import SpamCheckCard from '@/components/campaigns/SpamCheckCard.vue';
import SpamCheckDialog from '@/components/campaigns/SpamCheckDialog.vue';
import StepFooter from '@/components/campaigns/StepFooter.vue';
import { emptyAudience, plural } from '@/components/campaigns/campaignMeta';
import { countdownTooEarly } from '@/components/campaigns/countdown';
import { contentErrorFields, contentPayload, contentSnapshot, emptyContent, missingBody, parseEmails, toContentForm, withDesignSaved } from '@/components/campaigns/emailContent';
import { useCampaignSettings } from '@/composables/useCampaignSettings';
import { useCodeEditor } from '@/composables/useCodeEditor';
import { useEmailDesign } from '@/composables/useEmailDesign';
import { useEmailPreview } from '@/composables/useEmailPreview';
import { useFormErrors } from '@/composables/useFormErrors';
import { useLeaveGuard } from '@/composables/useLeaveGuard';
import { useSpamCheck } from '@/composables/useSpamCheck';
import { campaignService, type NewInstallsDraft } from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { confirmDialog } from '@/utils/confirm';
import { formatDateTime } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

/**
 * "Edit email first": the original email, copied and changed for the stores
 * that installed since the campaign went out. The original stays as it is.
 */
const STEPS = [
  { value: 'content', label: 'Content' },
  { value: 'review', label: 'Review & send' },
] as const;

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const canSend = computed(() => authStore.hasPermission('campaigns.send'));

const campaignId = Number(route.params.id);
const sendId = Number(route.params.sendId);
const campaignRoute = { name: 'campaign-detail', params: { id: campaignId }, query: { tab: 'installs' } };

const draft = ref<NewInstallsDraft | null>(null);
const form = reactive(emptyContent());
const { errors, clearErrors, showErrors } = useFormErrors(contentErrorFields(form));
const step = ref<string>('content');
const viewing = ref<number | null>(null);
const testEmails = ref(authStore.user?.email ?? '');
const aiAvailable = ref<boolean | undefined>();

const busyAction = ref<'save' | 'test' | 'send' | 'discard' | null>(null);
const busy = computed(() => busyAction.value !== null);
const leaving = ref(false);

const { rendered, html: renderedHtml, loading: renderLoading, sampleLabel, refresh: refreshRender } = useEmailPreview(() => ({
  ...form,
  audience: draft.value?.campaign.audience ?? emptyAudience(),
}));

const snapshot = () => contentSnapshot(form);
const saved = ref(snapshot());
const dirty = computed(() => snapshot() !== saved.value);
/** The server compares with the original; a change typed just now counts too. */
const edited = computed(() => dirty.value || designed.value || !!draft.value?.edited);

/** A design is saved at every step, without the form. */
const designed = ref(false);
const design = useEmailDesign({
  sendId,
  form,
  onSaved: () => {
    designed.value = true;
    saved.value = withDesignSaved(saved.value);
  },
});

const { settings, load: loadSettings, editPostalAddress } = useCampaignSettings();

const changePostalAddress = async (): Promise<boolean> => {
  if (!(await editPostalAddress())) return false;
  refreshRender();
  // It was checked with the old one.
  await spam.refresh();
  return true;
};

const editor = useCodeEditor({ design, form, settings: () => settings.value, editPostalAddress: changePostalAddress, ensureCampaign: async () => true });
const openCode = () => {
  step.value = 'content';
  editor.show('code');
};

const countdownWarning = computed(() => (form.content_mode === 'template' ? countdownTooEarly(design.state.countdowns[0]?.ends_at) : null));
// A test needs only something to show.
const hasContent = computed(() => !!form.subject.trim() && !missingBody(form));
const missing = computed(() => [!form.subject.trim() && 'a subject', missingBody(form), editor.missing].filter(Boolean) as string[]);

const summary = computed(() => [
  { label: 'Subject', value: form.subject.trim(), empty: 'Not set' },
  { label: 'Preview text', value: form.preheader.trim(), empty: 'None' },
  { label: 'From name', value: form.from_name.trim(), empty: "The email provider's" },
  { label: 'From email', value: form.from_email.trim() || settings.value?.from_email || '', empty: "The email provider's" },
  { label: 'Reply-to', value: form.reply_to.trim(), empty: "The email provider's" },
  { label: 'Content', value: edited.value ? 'Edited for the new installs' : 'As first sent', empty: '' },
  { label: 'Footer', value: editor.footerSummary, empty: 'None yet' },
  { label: 'Goes to', value: `${plural(draft.value?.joined ?? 0, 'store')} that installed since ${formatDateTime(draft.value?.since)}`, empty: '' },
  { label: 'Goes out', value: 'Right away', empty: '' },
  { label: 'Spam check', value: spam.summary, empty: 'Not checked' },
]);

useLeaveGuard(computed(() => dirty.value || editor.unsaved), {
  description: 'Your last changes to this email will be lost. Nothing has been sent to the new stores, and the email the first stores got stays as it is.',
  skip: () => busy.value || leaving.value,
});

const run = async (action: NonNullable<typeof busyAction.value>, task: () => Promise<void>) => {
  busyAction.value = action;
  try {
    await task();
  } finally {
    busyAction.value = null;
  }
};

/** False, with the errors shown, when it failed. */
const save = async (): Promise<boolean> => {
  clearErrors();
  try {
    const { data } = await campaignService.updateNewInstallsDraft(campaignId, sendId, contentPayload(form));
    // Not body_json: the editor holds the newer document.
    draft.value = { ...data, body_json: draft.value!.body_json };
    saved.value = snapshot();
    designed.value = false;
    return true;
  } catch (error) {
    showErrors(error);
    if (Object.keys(errors).length) step.value = 'content';
    toast.error('Could not save', { description: errorMessage(error, 'Please check the form.') });
    return false;
  }
};

/** Of the email as it is saved. */
const spam = useSpamCheck({
  sendId,
  form,
  design,
  editor,
  step,
  aiAvailable: () => aiAvailable.value,
  save: async () => {
    let done = false;
    await run('save', async () => {
      done = await save();
    });
    return done ? campaignId : null;
  },
  editPostalAddress: changePostalAddress,
});

const saveDraft = () => run('save', async () => {
  if (await save()) toast.success('Draft saved', { description: 'Nothing has been sent.' });
});

const sendTest = () => run('test', async () => {
  if (!(await save())) return;
  try {
    const response = await campaignService.testNewInstallsDraft(campaignId, sendId, parseEmails(testEmails.value));
    toast.success(response.message || 'Test sent');
  } catch (error) {
    toast.error('Could not send the test', { description: errorMessage(error, 'Please try again.') });
  }
});

const send = () => run('send', async () => {
  // Saving also counts the new stores again.
  if (!(await save())) return;
  const { joined, since, first_stores, edited: changed } = draft.value!;
  if (!joined) {
    toast.error('No new store is waiting for this campaign.');
    return;
  }

  await loadSettings();
  const { confirmed } = await confirmDialog({
    title: `Send to ${plural(joined, 'store')}?`,
    description:
      `“${form.subject.trim()}” goes out now to the stores that installed since ${formatDateTime(since)}. `
      + `The first ${plural(first_stores, 'store')} ${first_stores === 1 ? 'does' : 'do'} not get it again.`
      + (changed ? '' : ' You have not changed anything, so they get the same email as the first stores.')
      + editor.addressWarning(),
    confirmText: `Send to ${plural(joined, 'store')}`,
  });
  if (!confirmed) return;

  try {
    const response = await campaignService.sendNewInstallsDraft(campaignId, sendId);
    toast.success(response.message || 'Sending started');
    leaving.value = true;
    router.push(campaignRoute);
  } catch (error) {
    toast.error('Could not send', { description: errorMessage(error, 'Please try again.') });
  }
});

const discard = async () => {
  if (edited.value) {
    const { confirmed } = await confirmDialog({
      title: 'Discard your changes?',
      description: `Nothing has been sent to the ${plural(draft.value!.joined, 'new store')}. The email the first stores got stays as it is.`,
      confirmText: 'Discard',
      cancelText: 'Keep editing',
      destructive: true,
    });
    if (!confirmed) return;
  }
  await run('discard', async () => {
    try {
      await campaignService.discardNewInstallsDraft(campaignId, sendId);
      leaving.value = true;
      router.push(campaignRoute);
    } catch (error) {
      toast.error('Could not discard it', { description: errorMessage(error, 'Please try again.') });
    }
  });
};

onMounted(async () => {
  loadSettings();
  campaignService.audienceOptions().then(({ data }) => (aiAvailable.value = data.ai_available)).catch(() => (aiAvailable.value = false));
  try {
    const { data } = await campaignService.newInstallsDraft(campaignId, sendId);
    Object.assign(form, toContentForm(data));
    saved.value = snapshot();
    draft.value = data;
    design.open(campaignId);
    spam.open(campaignId);
  } catch (error) {
    // Sent or discarded meanwhile, or never there.
    toast.error('Could not open the email', { description: errorMessage(error, 'It may have been sent or discarded.') });
    leaving.value = true;
    router.replace(campaignRoute);
  }
});
</script>
