<template>
  <div>
    <PageHeader title="Campaigns" description="Marketing emails to the stores using your apps, sent in the background.">
      <template #actions>
        <Button variant="outline" @click="router.push({ name: 'campaign-suppressions' })">
          <MailX />
          Do-not-email list
        </Button>
        <Button v-if="canManage" @click="router.push({ name: 'campaign-edit', params: { id: 'new' } })">
          <Plus />
          New campaign
        </Button>
      </template>
    </PageHeader>

    <div class="mb-4 flex flex-wrap items-center gap-3">
      <SearchInput v-model="search" placeholder="Search campaigns" container-class="w-full sm:w-72" />
      <!-- Scrolls sideways where the tabs do not fit. -->
      <Tabs v-model="status" class="max-w-full min-w-0">
        <div class="no-scrollbar overflow-x-auto overflow-y-hidden">
          <TabsList aria-label="Status">
            <TabsTrigger v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</TabsTrigger>
          </TabsList>
        </div>
      </Tabs>
    </div>

    <Card class="gap-0 overflow-hidden py-0">
      <Table>
        <TableHeader class="bg-muted/50">
          <TableRow>
            <TableHead class="px-6">Campaign</TableHead>
            <TableHead class="px-6">Status</TableHead>
            <TableHead class="px-6">Recipients</TableHead>
            <TableHead class="px-6">Progress</TableHead>
            <TableHead class="px-6">Clicked</TableHead>
            <TableHead class="px-6">Opened</TableHead>
            <TableHead class="px-6">Created by</TableHead>
            <TableHead class="px-6">Sent</TableHead>
            <TableHead class="px-6"><span class="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="loading">
            <TableRow v-for="i in 4" :key="i">
              <TableCell class="px-6 py-4"><SkeletonLoader width="220px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="80px" height="20px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="50px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="140px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="40px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="40px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="90px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="90px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4" />
            </TableRow>
          </template>

          <TableEmpty v-else-if="campaigns.length === 0" :colspan="9">
            <Empty class="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Send /></EmptyMedia>
                <EmptyTitle>{{ filtered ? 'No campaigns match' : 'No campaigns yet' }}</EmptyTitle>
                <EmptyDescription>
                  {{ filtered ? 'Try another search or status.' : 'Write the first one: pick the stores, write the email, send it.' }}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </TableEmpty>

          <template v-else>
            <TableRow v-for="item in campaigns" :key="item.id">
              <TableCell class="max-w-sm px-6 py-4 whitespace-normal">
                <RouterLink
                  :to="openRoute(item)"
                  class="font-medium text-foreground hover:text-primary hover:underline hover:underline-offset-4"
                >
                  {{ item.name }}
                </RouterLink>
                <span v-if="item.subject" class="block truncate text-xs text-muted-foreground">{{ item.subject }}</span>
              </TableCell>
              <TableCell class="px-6 py-4">
                <CampaignStatusBadge :status="item.status" />
                <span v-if="item.new_installs && item.status !== 'draft'" class="mt-1 block text-xs whitespace-nowrap text-muted-foreground">New installs: on</span>
              </TableCell>
              <TableCell class="px-6 py-4 tabular-nums">{{ notStarted(item) ? '—' : formatCount(item.total_recipients) }}</TableCell>
              <TableCell class="px-6 py-4">
                <CampaignProgress :campaign="item" />
                <span v-if="item.failed_count" class="mt-1 block text-xs text-destructive tabular-nums">{{ formatCount(item.failed_count) }} failed</span>
              </TableCell>
              <TableCell class="px-6 py-4 whitespace-nowrap tabular-nums" :class="item.clicked_count === null && 'text-muted-foreground'">
                {{ engagement(item, item.clicked_count) }}
              </TableCell>
              <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">{{ engagement(item, item.opened_count) }}</TableCell>
              <TableCell class="px-6 py-4 text-muted-foreground">{{ item.created_by?.name ?? '—' }}</TableCell>
              <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground">{{ formatDate(item.started_at, '—') }}</TableCell>
              <TableCell class="px-6 py-4 text-right">
                <div class="flex justify-end gap-1">
                  <Button variant="ghost" size="icon-sm" title="Open" aria-label="Open" @click="router.push(openRoute(item))">
                    <component :is="item.status === 'draft' && canManage ? Pencil : Eye" />
                  </Button>
                  <Button v-if="canManage" variant="ghost" size="icon-sm" title="Duplicate" aria-label="Duplicate" @click="duplicate(item)">
                    <Copy />
                  </Button>
                  <Button
                    v-if="canManage && item.status === 'draft'"
                    variant="ghost"
                    size="icon-sm"
                    title="Delete"
                    aria-label="Delete"
                    class="text-destructive"
                    @click="remove(item)"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </template>
        </TableBody>
      </Table>
      <AppPagination
        v-if="!loading && total > 0"
        :current-page="page"
        :last-page="lastPage"
        :per-page="perPage"
        :total="total"
        :from="rangeFrom"
        :to="rangeTo"
        item-label="campaigns"
        @update:current-page="load"
        @update:per-page="(value) => { perPage = value; load(1); }"
      />
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';
import { Copy, Eye, MailX, Pencil, Plus, Send, Trash2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppPagination from '@/components/common/AppPagination.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import SearchInput from '@/components/common/SearchInput.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import CampaignProgress from '@/components/campaigns/CampaignProgress.vue';
import CampaignStatusBadge from '@/components/campaigns/CampaignStatusBadge.vue';
import { CAMPAIGN_STATUS, formatCount, isInFlight, percentOf } from '@/components/campaigns/campaignMeta';
import { campaignService, type Campaign, type CampaignStatus } from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { confirmDialog, escapeHtml } from '@/utils/confirm';
import { formatDate } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

const router = useRouter();
const authStore = useAuthStore();
const canManage = computed(() => authStore.hasPermission('campaigns.manage'));

const campaigns = ref<Campaign[]>([]);
const loading = ref(true);
const search = ref('');
const status = ref<CampaignStatus | 'all'>('all');
const page = ref(1);
const lastPage = ref(1);
const perPage = ref(15);
const total = ref(0);
const rangeFrom = ref<number | null>(null);
const rangeTo = ref<number | null>(null);

const statusOptions: { value: CampaignStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(Object.entries(CAMPAIGN_STATUS) as [CampaignStatus, { label: string }][]).map(([value, meta]) => ({ value, label: meta.label })),
];

/** Drafts and scheduled campaigns have no recipient list yet. */
const notStarted = (item: Campaign) => item.status === 'draft' || item.status === 'scheduled';

/** Null means it was not recorded, which is not the same as nobody. */
const engagement = (item: Campaign, count: number | null) => {
  if (notStarted(item)) return '—';
  return count === null ? 'Not tracked' : percentOf(count, item.sent_count);
};

const filtered = computed(() => search.value.trim() !== '' || status.value !== 'all');

/** A draft opens in the editor (for those who may edit it); anything else on its detail page. */
const openRoute = (item: Campaign): RouteLocationRaw =>
  item.status === 'draft' && canManage.value
    ? { name: 'campaign-edit', params: { id: item.id } }
    : { name: 'campaign-detail', params: { id: item.id } };

let request = 0;
const load = async (pageNumber = 1, { quiet = false } = {}) => {
  const current = ++request;
  if (!quiet) loading.value = true;
  try {
    const { data } = await campaignService.list({
      search: search.value.trim(),
      status: status.value === 'all' ? undefined : status.value,
      page: pageNumber,
      per_page: perPage.value,
    });
    if (current !== request) return;
    campaigns.value = data.data;
    page.value = data.current_page;
    lastPage.value = data.last_page;
    total.value = data.total;
    rangeFrom.value = data.from;
    rangeTo.value = data.to;
  } catch (error) {
    if (!quiet) toast.error('Could not load campaigns', { description: errorMessage(error, 'Please try again.') });
  } finally {
    if (current === request) loading.value = false;
  }
};

// Typing waits for a pause; picking a status applies at once.
let searchTimer: number | undefined;
watch(search, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => load(1), 300);
});
watch(status, () => load(1));
onBeforeUnmount(() => window.clearTimeout(searchTimer));

// Sends in progress move on their own; keep their progress current.
let pollTimer: number | undefined;
const schedulePoll = () => {
  window.clearTimeout(pollTimer);
  if (campaigns.value.some((item) => isInFlight(item.status))) {
    pollTimer = window.setTimeout(async () => {
      await load(page.value, { quiet: true });
      schedulePoll();
    }, 5000);
  }
};
watch(campaigns, schedulePoll);
onBeforeUnmount(() => window.clearTimeout(pollTimer));

const duplicate = async (item: Campaign) => {
  try {
    const { data } = await campaignService.duplicate(item.id);
    toast.success('Copied as a new draft');
    router.push({ name: 'campaign-edit', params: { id: data.id } });
  } catch (error) {
    toast.error('Could not copy it', { description: errorMessage(error, 'Please try again.') });
  }
};

const remove = async (item: Campaign) => {
  const { confirmed } = await confirmDialog({
    title: 'Delete this draft?',
    html: `<strong>${escapeHtml(item.name)}</strong> will be removed. Nothing has been sent.`,
    confirmText: 'Delete',
    destructive: true,
  });
  if (!confirmed) return;

  try {
    await campaignService.delete(item.id);
    toast.success('Draft deleted');
    await load(campaigns.value.length === 1 && page.value > 1 ? page.value - 1 : page.value);
  } catch (error) {
    toast.error('Could not delete it', { description: errorMessage(error, 'Please try again.') });
  }
};

onMounted(() => load());
</script>
