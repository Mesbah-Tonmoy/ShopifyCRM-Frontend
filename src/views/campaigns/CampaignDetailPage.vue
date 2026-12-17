<template>
  <div class="mx-auto max-w-6xl">
    <Button variant="ghost" class="-ml-3 mb-2 text-muted-foreground" @click="router.push({ name: 'campaigns' })">
      <ArrowLeft />
      Campaigns
    </Button>

    <div v-if="!campaign" class="flex justify-center py-20"><Spinner class="size-6" /></div>

    <template v-else>
      <PageHeader :title="campaign.name" :description="campaign.subject ?? undefined">
        <template #actions>
          <CampaignStatusBadge :status="campaign.status" />
          <template v-if="canSend">
            <Button v-if="campaign.status === 'scheduled'" variant="outline" :disabled="!!busy" @click="control('unschedule')">
              <Spinner v-if="busy === 'unschedule'" />
              <CalendarX2 v-else />
              Unschedule
            </Button>
            <Button v-if="(campaign.retryable_count ?? 0) > 0" variant="outline" :disabled="!!busy" @click="control('retry')">
              <Spinner v-if="busy === 'retry'" />
              <RotateCcw v-else />
              Retry failed
            </Button>
            <Button v-if="campaign.status === 'sending'" variant="outline" :disabled="!!busy" @click="control('pause')">
              <Spinner v-if="busy === 'pause'" />
              <Pause v-else />
              Pause
            </Button>
            <Button v-if="campaign.status === 'paused'" variant="outline" :disabled="!!busy" @click="control('resume')">
              <Spinner v-if="busy === 'resume'" />
              <Play v-else />
              Resume
            </Button>
            <Button
              v-if="['preparing', 'sending', 'paused'].includes(campaign.status)"
              variant="outline"
              class="text-destructive"
              :disabled="!!busy"
              @click="control('cancel')"
            >
              <Spinner v-if="busy === 'cancel'" />
              <Ban v-else />
              Cancel
            </Button>
          </template>
          <Button v-if="campaign.status === 'draft' && canManage" @click="router.push({ name: 'campaign-edit', params: { id: campaign.id } })">
            <Pencil />
            Edit
          </Button>
          <Button v-else-if="canManage" variant="outline" :disabled="!!busy" @click="duplicate">
            <Copy />
            Duplicate
          </Button>
        </template>
      </PageHeader>

      <AppAlert v-if="campaign.status === 'failed' && campaign.error" tone="danger" title="This campaign could not be sent" class="mb-6">
        {{ campaign.error }}
      </AppAlert>
      <AppAlert v-else-if="waitingForWorker" tone="warning" title="Waiting for the campaign worker" class="mb-6">
        The recipient list is built by the background worker for the campaigns queue. Nothing has been sent yet; if that worker
        isn't running, it carries on as soon as it starts.
      </AppAlert>
      <AppAlert v-else-if="campaign.status === 'paused'" tone="warning" title="Paused" class="mb-6">
        Nothing more is sent until you resume. {{ plural(pending, 'email') }} still to go.
      </AppAlert>
      <AppAlert v-else-if="campaign.status === 'scheduled' && campaign.scheduled_at" tone="info" title="Scheduled" class="mb-6">
        Goes out {{ formatDateTime(campaign.scheduled_at) }} ({{ formatRelative(campaign.scheduled_at) }}), to whoever is in the
        audience at that moment. To change it, unschedule it first.
      </AppAlert>

      <div class="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card v-for="stat in stats" :key="stat.label" class="gap-1 px-5 py-4">
          <span class="text-sm text-muted-foreground">{{ stat.label }}</span>
          <span :class="cn('font-heading text-2xl font-semibold tabular-nums', stat.class)">{{ stat.value }}</span>
        </Card>
      </div>

      <Card v-if="!['draft', 'scheduled'].includes(campaign.status)" class="mb-6 gap-3 px-5 py-4">
        <div class="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span class="font-medium">
            {{ campaign.status === 'preparing' ? 'Building the recipient list…' : `${progressPercent(campaign)}% done` }}
          </span>
          <span class="text-muted-foreground">{{ timingText }}</span>
        </div>
        <CampaignProgress :campaign="campaign" wide />
        <dl class="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
          <div v-if="campaign.sent_by"><dt class="inline">Sent by </dt><dd class="inline text-foreground">{{ campaign.sent_by.name }}</dd></div>
          <div v-if="campaign.created_by"><dt class="inline">Written by </dt><dd class="inline text-foreground">{{ campaign.created_by.name }}</dd></div>
          <div><dt class="inline">Via </dt><dd class="inline text-foreground">{{ providerLabel }}</dd></div>
          <div v-if="campaign.bounced_count">
            <dt class="inline">Bounced </dt><dd class="inline text-destructive tabular-nums">{{ formatCount(campaign.bounced_count) }}</dd>
          </div>
          <div v-if="campaign.complained_count">
            <dt class="inline">Marked as spam </dt><dd class="inline text-destructive tabular-nums">{{ formatCount(campaign.complained_count) }}</dd>
          </div>
        </dl>
      </Card>

      <Card class="gap-0 overflow-hidden py-0">
        <div class="flex flex-wrap items-center gap-3 border-b px-6 py-4">
          <h2 class="mr-auto font-heading text-base font-semibold">Recipients</h2>
          <SearchInput v-model="recipientSearch" placeholder="Search email" container-class="w-full sm:w-60" />
          <SelectInput v-model="recipientStatus" :options="recipientStatusOptions" select-class="w-36" />
        </div>
        <Table>
          <TableHeader class="bg-muted/50">
            <TableRow>
              <TableHead class="px-6">Email</TableHead>
              <TableHead class="px-6">Store</TableHead>
              <TableHead class="px-6">App</TableHead>
              <TableHead class="px-6">Status</TableHead>
              <TableHead class="px-6">Sent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <template v-if="recipientsLoading">
              <TableRow v-for="i in 5" :key="i">
                <TableCell class="px-6 py-4"><SkeletonLoader width="200px" height="16px" /></TableCell>
                <TableCell class="px-6 py-4"><SkeletonLoader width="140px" height="16px" /></TableCell>
                <TableCell class="px-6 py-4"><SkeletonLoader width="100px" height="16px" /></TableCell>
                <TableCell class="px-6 py-4"><SkeletonLoader width="70px" height="20px" /></TableCell>
                <TableCell class="px-6 py-4"><SkeletonLoader width="110px" height="16px" /></TableCell>
              </TableRow>
            </template>
            <TableEmpty v-else-if="recipients.length === 0" :colspan="5">
              <Empty class="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><Users /></EmptyMedia>
                  <EmptyTitle>{{ recipientEmptyTitle }}</EmptyTitle>
                </EmptyHeader>
              </Empty>
            </TableEmpty>
            <template v-else>
              <TableRow v-for="row in recipients" :key="row.id">
                <TableCell class="px-6 py-4 font-medium">{{ row.email }}</TableCell>
                <TableCell class="max-w-56 truncate px-6 py-4 text-muted-foreground">{{ row.store_name || row.store_url || '—' }}</TableCell>
                <TableCell class="px-6 py-4 text-muted-foreground">{{ row.app_name ?? '—' }}</TableCell>
                <TableCell class="max-w-72 px-6 py-4 whitespace-normal">
                  <div class="flex flex-wrap gap-1.5">
                    <StatusBadge :tone="RECIPIENT_STATUS[row.status].tone">{{ RECIPIENT_STATUS[row.status].label }}</StatusBadge>
                    <StatusBadge v-if="row.complained_at" tone="warning">Marked as spam</StatusBadge>
                  </div>
                  <span v-if="row.error" class="mt-1 block text-xs break-words text-muted-foreground">{{ row.error }}</span>
                </TableCell>
                <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground">{{ formatDateTime(row.sent_at, '—') }}</TableCell>
              </TableRow>
            </template>
          </TableBody>
        </Table>
        <AppPagination
          v-if="!recipientsLoading && recipientTotal > 0"
          :current-page="recipientPage"
          :last-page="recipientLastPage"
          :per-page="recipientPerPage"
          :total="recipientTotal"
          :from="recipientFrom"
          :to="recipientTo"
          item-label="recipients"
          @update:current-page="(value) => loadRecipients(value)"
          @update:per-page="(value) => { recipientPerPage = value; loadRecipients(1); }"
        />
      </Card>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Ban, CalendarX2, Copy, Pause, Pencil, Play, RotateCcw, Users } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppAlert from '@/components/common/AppAlert.vue';
import AppPagination from '@/components/common/AppPagination.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import SearchInput from '@/components/common/SearchInput.vue';
import SelectInput from '@/components/common/SelectInput.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import CampaignProgress from '@/components/campaigns/CampaignProgress.vue';
import CampaignStatusBadge from '@/components/campaigns/CampaignStatusBadge.vue';
import { RECIPIENT_STATUS, formatCount, isInFlight, plural, progressPercent } from '@/components/campaigns/campaignMeta';
import { campaignService, type Campaign, type CampaignProgress as Progress, type CampaignRecipient, type RecipientStatus } from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { confirmDialog } from '@/utils/confirm';
import { formatDateTime, formatRelative } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';
import echo from '@/utils/echo';

// Polling is the fallback; once live updates arrive it only double-checks.
const POLL_MS = 4000;
const LIVE_POLL_MS = 20000;

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const canSend = computed(() => authStore.hasPermission('campaigns.send'));
const canManage = computed(() => authStore.hasPermission('campaigns.manage'));

const id = Number(route.params.id);
const campaign = ref<Campaign | null>(null);
const busy = ref<keyof typeof CONTROLS | 'duplicate' | null>(null);

const pending = computed(() => {
  const c = campaign.value;
  return c ? Math.max(0, c.total_recipients - c.sent_count - c.failed_count - c.skipped_count - c.bounced_count) : 0;
});

// Building the list takes seconds; a couple of minutes means no worker has
// picked the job up. Re-evaluated on every poll, as each load replaces the
// campaign.
const waitingForWorker = computed(() => {
  const c = campaign.value;
  return !!c && c.status === 'preparing' && Date.now() - new Date(c.updated_at).getTime() > 2 * 60_000;
});

const stats = computed(() => {
  const c = campaign.value!;
  const draft = c.status === 'draft' || c.status === 'scheduled';
  return [
    { label: 'Recipients', value: draft ? '—' : formatCount(c.total_recipients), class: '' },
    { label: 'Sent', value: draft ? '—' : formatCount(c.sent_count), class: '' },
    { label: 'Failed', value: draft ? '—' : formatCount(c.failed_count), class: c.failed_count ? 'text-destructive' : '' },
    { label: 'Skipped', value: draft ? '—' : formatCount(c.skipped_count), class: '' },
  ];
});

const timingText = computed(() => {
  const c = campaign.value!;
  if (c.finished_at) return `Finished ${formatDateTime(c.finished_at)}`;
  if (c.started_at) return `Started ${formatRelative(c.started_at)}`;
  return '';
});

const providerLabel = computed(() => {
  const key = campaign.value?.mail_provider;
  const names: Record<string, string> = { ses: 'Amazon SES', sendgrid: 'SendGrid', mailtrap: 'Mailtrap' };
  return key ? (names[key] ?? key) : 'the default mailer';
});

/* -- Recipients table -- */
const recipients = ref<CampaignRecipient[]>([]);
const recipientsLoading = ref(true);
const recipientSearch = ref('');
const recipientStatus = ref<RecipientStatus | 'all'>('all');
const recipientPage = ref(1);
const recipientLastPage = ref(1);
const recipientPerPage = ref(25);
const recipientTotal = ref(0);
const recipientFrom = ref<number | null>(null);
const recipientTo = ref<number | null>(null);

const recipientStatusOptions: { value: RecipientStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(Object.entries(RECIPIENT_STATUS) as [RecipientStatus, { label: string }][]).map(([value, meta]) => ({ value, label: meta.label })),
];

const recipientEmptyTitle = computed(() => {
  if (recipientSearch.value.trim() || recipientStatus.value !== 'all') return 'No recipients match';
  if (campaign.value?.status === 'draft') return 'The recipient list is built when the campaign is sent';
  if (campaign.value?.status === 'preparing') return 'Building the recipient list…';
  return 'No recipients';
});

let recipientRequest = 0;
const loadRecipients = async (pageNumber = 1, { quiet = false } = {}) => {
  const current = ++recipientRequest;
  if (!quiet) recipientsLoading.value = true;
  try {
    const { data } = await campaignService.recipients(id, {
      status: recipientStatus.value === 'all' ? undefined : recipientStatus.value,
      search: recipientSearch.value.trim(),
      page: pageNumber,
      per_page: recipientPerPage.value,
    });
    if (current !== recipientRequest) return;
    recipients.value = data.data;
    recipientPage.value = data.current_page;
    recipientLastPage.value = data.last_page;
    recipientTotal.value = data.total;
    recipientFrom.value = data.from;
    recipientTo.value = data.to;
  } catch (error) {
    if (!quiet) toast.error('Could not load the recipients', { description: errorMessage(error, 'Please try again.') });
  } finally {
    if (current === recipientRequest) recipientsLoading.value = false;
  }
};

let searchTimer: number | undefined;
watch(recipientSearch, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => loadRecipients(1), 300);
});
watch(recipientStatus, () => loadRecipients(1));

/* -- Campaign + polling while it sends -- */
const load = async ({ quiet = false } = {}) => {
  try {
    const { data } = await campaignService.get(id);
    campaign.value = data;
  } catch (error) {
    if (quiet) return;
    toast.error('Could not load the campaign', { description: errorMessage(error, 'It may have been deleted.') });
    router.replace({ name: 'campaigns' });
  }
};

let pollTimer: number | undefined;
const live = ref(false);
const schedulePoll = () => {
  window.clearTimeout(pollTimer);
  if (!campaign.value || !isInFlight(campaign.value.status)) return;
  pollTimer = window.setTimeout(async () => {
    await Promise.all([load({ quiet: true }), loadRecipients(recipientPage.value, { quiet: true })]);
    schedulePoll();
  }, live.value ? LIVE_POLL_MS : POLL_MS);
};

watch(() => campaign.value?.status, schedulePoll);

/* -- Live progress (CampaignProgressUpdated over Reverb) -- */
const channel = `campaigns.${id}`;
let recipientsTimer: number | undefined;
const onProgress = (event: { campaign: Progress }) => {
  if (!campaign.value || event.campaign.id !== id) return;
  const wasLive = live.value;
  live.value = true;
  campaign.value = { ...campaign.value, ...event.campaign };
  if (!wasLive) schedulePoll();
  // Several chunks may report within a second; refresh the table once.
  window.clearTimeout(recipientsTimer);
  recipientsTimer = window.setTimeout(() => loadRecipients(recipientPage.value, { quiet: true }), 1000);
  // retryable_count is not in the event; fetch it once the campaign settles.
  if (['completed', 'paused'].includes(event.campaign.status)) load({ quiet: true });
};

onBeforeUnmount(() => {
  window.clearTimeout(pollTimer);
  window.clearTimeout(searchTimer);
  window.clearTimeout(recipientsTimer);
  echo.leave(channel);
});

/* -- Actions -- */
const CONTROLS = {
  unschedule: { call: campaignService.unschedule, done: 'Back to draft', confirm: null },
  retry: {
    call: campaignService.retryFailed,
    done: 'Retrying the failed emails',
    confirm: {
      title: 'Retry the failed emails?',
      description: 'Emails that failed for a temporary reason are sent again. Addresses that were refused outright are left alone.',
      confirmText: 'Retry',
      cancelText: 'Not now',
      destructive: false,
    },
  },
  pause: { call: campaignService.pause, done: 'Paused', confirm: null },
  resume: { call: campaignService.resume, done: 'Sending resumed', confirm: null },
  cancel: {
    call: campaignService.cancel,
    done: 'Campaign cancelled',
    confirm: {
      title: 'Cancel this campaign?',
      description: 'Emails not sent yet will not be sent. This cannot be undone; emails already sent stay sent.',
      confirmText: 'Cancel campaign',
      cancelText: 'Keep sending',
      destructive: true,
    },
  },
} as const;

const control = async (action: keyof typeof CONTROLS) => {
  const { call, done, confirm } = CONTROLS[action];
  if (confirm && !(await confirmDialog({ ...confirm })).confirmed) return;

  busy.value = action;
  try {
    const { data } = await call(id);
    campaign.value = data;
    toast.success(done);
    loadRecipients(recipientPage.value, { quiet: true });
  } catch (error) {
    toast.error('Could not do that', { description: errorMessage(error, 'Please try again.') });
    load({ quiet: true });
  } finally {
    busy.value = null;
  }
};

const duplicate = async () => {
  busy.value = 'duplicate';
  try {
    const { data } = await campaignService.duplicate(id);
    toast.success('Copied as a new draft');
    router.push({ name: 'campaign-edit', params: { id: data.id } });
  } catch (error) {
    toast.error('Could not copy it', { description: errorMessage(error, 'Please try again.') });
  } finally {
    busy.value = null;
  }
};

onMounted(async () => {
  await load();
  loadRecipients();
  echo.private(channel).listen('.campaign.progress', onProgress);
});
</script>
