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
          <Button v-if="canSend && campaign.status === 'completed' && installs && !installs.settings" variant="outline" :disabled="!!busy" @click="installsOpen = true">
            <Store />
            Send to new installs
          </Button>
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
        <template v-if="byTimezone">Time zones whose time passes in the meantime are sent as soon as you resume.</template>
      </AppAlert>
      <AppAlert v-else-if="campaign.status === 'scheduled' && campaign.scheduled_at" tone="info" title="Scheduled" class="mb-6">
        Goes out {{ goesOutText(campaign) }}. The first email leaves {{ formatRelative(campaign.scheduled_at) }}, and it goes to
        whoever is in the audience then.
        <template v-if="campaign.new_installs">After that, each new store gets it {{ afterInstalling(campaign.new_installs) }}{{ untilText(campaign.new_installs) }}.</template>
        To change it, unschedule it first.
      </AppAlert>
      <AppAlert v-else-if="campaign.status === 'sending' && byTimezone" tone="info" title="Sending by time zone" class="mb-6">
        Each store gets it at its own local time, so this can take about a day. You can pause or cancel between time zones.
      </AppAlert>

      <div class="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card v-for="stat in stats" :key="stat.label" class="gap-1 px-5 py-4">
          <span class="text-sm text-muted-foreground">{{ stat.label }}</span>
          <span :class="cn('font-heading text-2xl font-semibold tabular-nums', stat.class)">{{ stat.value }}</span>
          <span v-if="stat.note" class="text-xs text-muted-foreground">{{ stat.note }}</span>
        </Card>
      </div>

      <Card v-if="['preparing', 'sending', 'paused'].includes(campaign.status)" class="mb-6 gap-3 px-5 py-4">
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
          <div><dt class="inline">Via </dt><dd class="inline text-foreground">{{ providerName(campaign.mail_provider) }}</dd></div>
          <div v-if="campaign.bounced_count">
            <dt class="inline">Bounced </dt><dd class="inline text-destructive tabular-nums">{{ formatCount(campaign.bounced_count) }}</dd>
          </div>
          <div v-if="campaign.complained_count">
            <dt class="inline">Marked as spam </dt><dd class="inline text-destructive tabular-nums">{{ formatCount(campaign.complained_count) }}</dd>
          </div>
        </dl>
      </Card>

      <CampaignTimezones v-if="notStarted && byTimezone && campaign.status === 'scheduled'" :campaign="campaign" />
      <CampaignRecipients v-else-if="notStarted" :campaign="campaign" />

      <Tabs v-else v-model="tab" class="gap-6">
        <div class="max-w-full no-scrollbar overflow-x-auto overflow-y-hidden">
          <TabsList>
            <TabsTrigger v-for="item in tabs" :key="item.value" :value="item.value">{{ item.label }}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent v-if="byTimezone" value="timezones">
          <CampaignTimezones :campaign="campaign" />
        </TabsContent>

        <TabsContent v-for="value in reportTabs" :key="value" :value="value">
          <div v-if="!report" class="flex justify-center py-20">
            <Spinner v-if="!reportFailed" class="size-6" />
            <div v-else class="flex flex-col items-center gap-4 text-sm text-muted-foreground">
              The report could not be loaded.
              <Button variant="outline" size="sm" @click="loadReport">Try again</Button>
            </div>
          </div>
          <CampaignOverview
            v-else-if="value === 'overview'"
            v-model:human-only="humanOnly"
            :campaign="campaign"
            :report="report"
            @show-link="showLink"
            @open-tab="(next) => (tab = next)"
          />
          <div v-else-if="value === 'activity'" class="flex flex-col gap-6">
            <LinkTable :report="report" @show="showLink">
              <template #actions>
                <Button variant="outline" size="sm" @click="tab = 'clicks'">Click map</Button>
              </template>
            </LinkTable>
            <LinkActivityLog id="link-activity-log" v-model:link="activityLink" v-model:mode="activityMode" :campaign-id="campaign.id" :links="report.links" />
          </div>
          <ClickMap v-else-if="value === 'clicks'" :campaign-id="campaign.id" :report="report" />
          <CampaignLocations v-else :report="report" />
        </TabsContent>

        <TabsContent value="recipients">
          <CampaignRecipients ref="recipientsTable" :campaign="campaign" />
        </TabsContent>

        <TabsContent v-if="hasInstallsTab" value="installs">
          <CampaignNewInstalls
            v-if="installs"
            :data="installs"
            :can-send="canSend"
            :can-manage="canManage"
            :busy="!!installsBusy"
            @open="installsOpen = true"
            @turn-off="turnOff"
            @edit-draft="editInstallsEmail"
            @discard-draft="discardInstallsEmail"
            @view-email="(version) => (viewing = version)"
            @control="controlSend"
          />
          <div v-else class="flex justify-center py-20">
            <Spinner v-if="!installsFailed" class="size-6" />
            <div v-else class="flex flex-col items-center gap-4 text-sm text-muted-foreground">
              The new installs could not be loaded.
              <Button variant="outline" size="sm" @click="loadInstalls">Try again</Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <SendToNewInstallsDialog
        v-if="installs"
        v-model:open="installsOpen"
        :data="installs"
        :audience="campaign.audience"
        :can-edit="canManage"
        :busy="installsBusy === 'other' ? null : installsBusy"
        @once="sendOnce"
        @edit="editInstallsEmail"
        @auto="automate"
      />
      <SentEmailDialog v-model="viewing" :campaign-id="campaign.id" :note="viewingNote" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Ban, CalendarX2, Copy, Pause, Pencil, Play, RotateCcw, Store } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppAlert from '@/components/common/AppAlert.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import CampaignNewInstalls from '@/components/campaigns/CampaignNewInstalls.vue';
import CampaignOverview from '@/components/campaigns/CampaignOverview.vue';
import CampaignProgress from '@/components/campaigns/CampaignProgress.vue';
import CampaignRecipients from '@/components/campaigns/CampaignRecipients.vue';
import CampaignStatusBadge from '@/components/campaigns/CampaignStatusBadge.vue';
import CampaignTimezones from '@/components/campaigns/CampaignTimezones.vue';
import ClickMap from '@/components/campaigns/ClickMap.vue';
import LinkActivityLog from '@/components/campaigns/LinkActivityLog.vue';
import LinkTable from '@/components/campaigns/LinkTable.vue';
import SendToNewInstallsDialog from '@/components/campaigns/SendToNewInstallsDialog.vue';
import SentEmailDialog from '@/components/campaigns/SentEmailDialog.vue';
import { formatCount, isInFlight, percentOf, plural, progressPercent, providerName } from '@/components/campaigns/campaignMeta';
import { afterInstalling, untilText, versionLabel } from '@/components/campaigns/newInstalls';
import { goesOutText } from '@/components/campaigns/sendTiming';
import {
  campaignService,
  type Campaign,
  type CampaignNewInstalls as NewInstalls,
  type CampaignProgress as Progress,
  type CampaignReport,
  type CampaignSend,
  type NewInstallSettings,
} from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { confirmDialog } from '@/utils/confirm';
import { formatDateTime, formatRelative } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';
import echo from '@/utils/echo';

// The world map is large; loaded only when its tab is opened.
const CampaignLocations = defineAsyncComponent(() => import('@/components/campaigns/CampaignLocations.vue'));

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

// Drafts and scheduled campaigns have no recipients, so nothing to report.
const notStarted = computed(() => ['draft', 'scheduled'].includes(campaign.value?.status ?? 'draft'));
const byTimezone = computed(() => campaign.value?.send_mode === 'timezones');
const tracked = computed(() => !!campaign.value && (campaign.value.clicked_count !== null || campaign.value.opened_count !== null));

interface Stat {
  label: string;
  value: string;
  note?: string;
  class?: string;
}

const stats = computed<Stat[]>(() => {
  const c = campaign.value!;

  if (tracked.value) {
    const r = report.value;
    const opens = r ? (humanOnly.value ? r.opened : r.opened_all) : 0;
    const stat = (label: string, on: boolean, count: number, note = plural(count, 'store')): Stat => {
      if (!on) return { label, value: '—', note: 'Not tracked' };
      return r ? { label, value: percentOf(count, c.sent_count), note } : { label, value: '…', note: ' ' };
    };
    return [
      { label: 'Sent', value: formatCount(c.sent_count), note: `of ${plural(c.total_recipients, 'recipient')}` },
      stat('Clicked', c.clicked_count !== null, r?.clicked ?? 0),
      stat('Opened, estimate', c.opened_count !== null, opens, `${plural(opens, 'store')}, ${humanOnly.value ? 'without' : 'with'} automatic opens`),
      stat('Unsubscribed', true, r?.unsubscribed ?? 0),
    ];
  }

  const count = (value: number) => (notStarted.value ? '—' : formatCount(value));
  return [
    { label: 'Recipients', value: count(c.total_recipients) },
    { label: 'Sent', value: count(c.sent_count) },
    { label: 'Failed', value: count(c.failed_count), class: c.failed_count ? 'text-destructive' : '' },
    { label: 'Skipped', value: count(c.skipped_count) },
  ];
});

/* -- Report -- */
const report = ref<CampaignReport | null>(null);
const reportFailed = ref(false);
const humanOnly = ref(true);

const loadReport = async () => {
  if (notStarted.value) return;
  try {
    const { data } = await campaignService.report(id);
    report.value = data;
    reportFailed.value = false;
  } catch {
    // A failed refresh keeps the last numbers on screen.
    reportFailed.value = !report.value;
  }
};

/* -- New installs -- */
const installs = ref<NewInstalls | null>(null);
const installsFailed = ref(false);
const installsOpen = ref(false);
const installsBusy = ref<'once' | 'auto' | 'edit' | 'other' | null>(null);
/** The version shown under "View email". */
const viewing = ref<number | null>(null);
const viewingNote = computed(() => versionLabel(installs.value?.versions.find(({ id: version }) => version === viewing.value)));

// Nothing to follow before the first send is done, unless it was asked for in Review.
const hasInstallsTab = computed(() => !!campaign.value && !notStarted.value && (campaign.value.status === 'completed' || !!campaign.value.new_installs));

let installsTimer: number | undefined;
const loadInstalls = async () => {
  window.clearTimeout(installsTimer);
  if (!hasInstallsTab.value) return;
  try {
    const { data } = await campaignService.newInstalls(id);
    installs.value = data;
    installsFailed.value = false;
  } catch {
    installsFailed.value = !installs.value;
  }
  // The campaign's own status says nothing about a later send, so look again until it is done.
  if (installs.value?.sends.some(({ kind, status }) => kind === 'once' && ['preparing', 'sending'].includes(status))) {
    installsTimer = window.setTimeout(() => Promise.all([load({ quiet: true }), loadInstalls()]), POLL_MS);
  }
};

/** Run something on the new installs, then show where things stand. */
const onInstalls = async (action: NonNullable<typeof installsBusy.value>, call: () => Promise<{ message?: string }>, done?: string) => {
  installsBusy.value = action;
  try {
    const response = await call();
    toast.success(done ?? response.message ?? 'Done');
    installsOpen.value = false;
  } catch (error) {
    toast.error('Could not do that', { description: errorMessage(error, 'Please try again.') });
  } finally {
    await Promise.all([load({ quiet: true }), loadInstalls()]);
    installsBusy.value = null;
    recipientsTable.value?.refresh();
  }
};

const showInstalls = () => {
  tab.value = 'installs';
};

const sendOnce = async () => {
  await onInstalls('once', () => campaignService.sendToNewInstalls(id));
  if (!installsOpen.value) showInstalls();
};

const automate = async (settings: NewInstallSettings & { version_id: number | null; send_to_joined: boolean }) => {
  const turningOn = !installs.value?.settings;
  await onInstalls('auto', () => campaignService.automate(id, settings), turningOn ? 'Turned on' : 'Saved');
  if (!installsOpen.value) showInstalls();
};

const turnOff = async () => {
  const { confirmed } = await confirmDialog({
    title: 'Stop sending to new installs?',
    description: 'Stores that install from now on do not get this campaign, and those still waiting are dropped. You can turn it on again later.',
    confirmText: 'Turn off',
    cancelText: 'Keep it on',
    destructive: true,
  });
  if (confirmed) await onInstalls('other', () => campaignService.stopAutomation(id), 'Turned off');
};

const editInstallsEmail = async () => {
  installsBusy.value = 'edit';
  try {
    const { data } = await campaignService.openNewInstallsDraft(id);
    installsOpen.value = false;
    // Let the dialog close first: leaving mid-animation could blank the next page.
    await nextTick();
    router.push({ name: 'campaign-new-installs-email', params: { id, sendId: data.id } });
  } catch (error) {
    toast.error('Could not open the email', { description: errorMessage(error, 'Please try again.') });
  } finally {
    installsBusy.value = null;
  }
};

const discardInstallsEmail = async () => {
  const draft = installs.value?.draft;
  if (!draft) return;
  const { confirmed } = await confirmDialog({
    title: 'Discard this email?',
    description: 'Nothing has been sent to the new stores. The email the first stores got stays as it is.',
    confirmText: 'Discard',
    cancelText: 'Keep it',
    destructive: true,
  });
  if (confirmed) await onInstalls('other', () => campaignService.discardNewInstallsDraft(id, draft.id));
};

const controlSend = async (send: CampaignSend, action: 'pause' | 'resume' | 'cancel' | 'retry-failed') => {
  if (action === 'cancel') {
    const { confirmed } = await confirmDialog({
      title: 'Cancel this send?',
      description: 'The stores that have not got it yet count as new installs again. Emails already sent stay sent.',
      confirmText: 'Cancel send',
      cancelText: 'Keep sending',
      destructive: true,
    });
    if (!confirmed) return;
  }
  await onInstalls('other', () => campaignService.controlSend(id, send.id, action));
};

/* -- Tabs; the open one is in the address, so Back and Reload keep it -- */
const TABS = [
  { value: 'timezones', label: 'Time zones' },
  { value: 'overview', label: 'Overview' },
  { value: 'activity', label: 'Link activity' },
  { value: 'clicks', label: 'Click map' },
  { value: 'locations', label: 'Locations' },
  { value: 'recipients', label: 'Recipients' },
  { value: 'installs', label: 'New installs' },
] as const;
type Tab = (typeof TABS)[number]['value'];

const tabs = computed(() => TABS.filter(({ value }) => {
  if (value === 'timezones') return byTimezone.value;
  if (value === 'installs') return hasInstallsTab.value;
  return ['overview', 'recipients'].includes(value) || campaign.value?.clicked_count !== null;
}));
const reportTabs = computed(() => tabs.value.map(({ value }) => value).filter((value) => !['recipients', 'timezones', 'installs'].includes(value)));

const tab = computed<Tab>({
  get: () => {
    const picked = tabs.value.find(({ value }) => value === route.query.tab)?.value;
    if (picked) return picked;
    // While zones are still to come, they are what there is to follow.
    if (byTimezone.value && campaign.value?.status !== 'completed') return 'timezones';
    // Without tracking there is little to see in the overview; open on the list.
    return tracked.value ? 'overview' : 'recipients';
  },
  set: (value) => void router.replace({ query: { ...route.query, tab: value } }),
});

const activityLink = ref('all');
const activityMode = ref('each');
/** A number in a link table: the stores behind it. */
const showLink = async (link: string) => {
  activityLink.value = link;
  activityMode.value = link === 'all' ? 'each' : 'store';
  await router.replace({ query: { ...route.query, tab: 'activity' } });
  await nextTick();
  // The log is under the link table, often below the edge of the screen.
  document.getElementById('link-activity-log')?.scrollIntoView({ behavior: 'smooth' });
};

const timingText = computed(() => {
  const c = campaign.value!;
  if (c.finished_at) return `Finished ${formatDateTime(c.finished_at)}`;
  if (c.started_at) return `Started ${formatRelative(c.started_at)}`;
  return '';
});

const recipientsTable = ref<{ refresh: () => Promise<void> } | null>(null);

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
    await Promise.all([load({ quiet: true }), recipientsTable.value?.refresh()]);
    schedulePoll();
  }, live.value ? LIVE_POLL_MS : POLL_MS);
};

watch(() => campaign.value?.status, schedulePoll);
// Offered, or different, once the first send has finished.
watch(() => [campaign.value?.status, !!campaign.value?.new_installs], loadInstalls);

// Clicks and opens keep coming long after the sending is done.
const REPORT_MS = 30_000;
const reportTimer = window.setInterval(() => {
  if (document.hidden) return;
  if (tracked.value) loadReport();
  // Stores come due, and join, without anything happening on this page.
  if (tab.value === 'installs' && installs.value) loadInstalls();
}, REPORT_MS);

/* -- Live progress (CampaignProgressUpdated over Reverb) -- */
const channel = `campaigns.${id}`;
let recipientsTimer: number | undefined;
const onProgress = (event: { campaign: Progress }) => {
  if (!campaign.value || event.campaign.id !== id) return;
  const wasLive = live.value;
  live.value = true;
  campaign.value = { ...campaign.value, ...event.campaign };
  if (!wasLive) schedulePoll();
  // Several chunks may report within a second; refresh the rest once.
  window.clearTimeout(recipientsTimer);
  recipientsTimer = window.setTimeout(() => {
    recipientsTable.value?.refresh();
    loadReport();
    if (tab.value === 'installs') loadInstalls();
  }, 1000);
  // retryable_count is not in the event; fetch it once the campaign settles.
  if (['completed', 'paused'].includes(event.campaign.status)) load({ quiet: true });
};

onBeforeUnmount(() => {
  window.clearTimeout(pollTimer);
  window.clearInterval(reportTimer);
  window.clearTimeout(recipientsTimer);
  window.clearTimeout(installsTimer);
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
    recipientsTable.value?.refresh();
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
  loadReport();
  echo.private(channel).listen('.campaign.progress', onProgress);
});
</script>
