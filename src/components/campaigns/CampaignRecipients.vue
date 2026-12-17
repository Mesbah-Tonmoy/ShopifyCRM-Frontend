<template>
  <Card class="gap-0 overflow-hidden py-0">
    <div class="flex flex-wrap items-center gap-3 border-b px-6 py-4">
      <h2 class="mr-auto font-heading text-base font-semibold">Recipients</h2>
      <SearchInput v-model="recipientSearch" placeholder="Search email" container-class="w-full sm:w-60" />
      <SelectInput v-model="recipientStatus" :options="recipientStatusOptions" select-class="w-36" />
    </div>
    <Table>
      <TableHeader class="bg-muted/50">
        <TableRow>
          <TableHead class="px-6">Recipient</TableHead>
          <TableHead class="px-6">App</TableHead>
          <TableHead class="px-6">Status</TableHead>
          <TableHead class="px-6">Sent</TableHead>
          <TableHead v-if="tracksClicks" class="px-6">Clicked</TableHead>
          <TableHead v-if="tracksOpens" class="px-6">Opened</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <template v-if="recipientsLoading">
          <TableRow v-for="i in 5" :key="i">
            <TableCell class="px-6 py-4"><SkeletonLoader width="200px" height="16px" /></TableCell>
            <TableCell class="px-6 py-4"><SkeletonLoader width="100px" height="16px" /></TableCell>
            <TableCell class="px-6 py-4"><SkeletonLoader width="70px" height="20px" /></TableCell>
            <TableCell class="px-6 py-4"><SkeletonLoader width="110px" height="16px" /></TableCell>
            <TableCell v-if="tracksClicks" class="px-6 py-4"><SkeletonLoader width="110px" height="16px" /></TableCell>
            <TableCell v-if="tracksOpens" class="px-6 py-4"><SkeletonLoader width="110px" height="16px" /></TableCell>
          </TableRow>
        </template>
        <TableEmpty v-else-if="recipients.length === 0" :colspan="4 + Number(tracksClicks) + Number(tracksOpens)">
          <Empty class="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon"><Users /></EmptyMedia>
              <EmptyTitle>{{ recipientEmptyTitle }}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        </TableEmpty>
        <template v-else>
          <TableRow v-for="row in recipients" :key="row.id">
            <TableCell class="max-w-72 px-6 py-4">
              <span class="block truncate font-medium" :title="row.email">{{ row.email }}</span>
              <span v-if="row.store_name || row.store_url" class="block truncate text-xs text-muted-foreground">{{ row.store_name || row.store_url }}</span>
            </TableCell>
            <TableCell class="px-6 py-4 text-muted-foreground">{{ row.app_name ?? '—' }}</TableCell>
            <TableCell class="max-w-72 px-6 py-4 whitespace-normal">
              <div class="flex flex-wrap gap-1.5">
                <StatusBadge :tone="RECIPIENT_STATUS[row.status].tone">{{ RECIPIENT_STATUS[row.status].label }}</StatusBadge>
                <StatusBadge v-if="row.complained_at" tone="warning">Marked as spam</StatusBadge>
              </div>
              <span v-if="row.error" class="mt-1 block text-xs break-words text-muted-foreground">{{ row.error }}</span>
            </TableCell>
            <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground">{{ formatDateTime(row.sent_at, '—') }}</TableCell>
            <TableCell v-if="tracksClicks" class="px-6 py-4 whitespace-nowrap">
              {{ formatDateTime(row.first_clicked_at, '—') }}
              <span v-if="row.click_count > 1" class="block text-xs text-muted-foreground">{{ plural(row.click_count, 'click') }}</span>
            </TableCell>
            <TableCell v-if="tracksOpens" class="px-6 py-4 whitespace-nowrap text-muted-foreground">
              {{ row.first_opened_at ? formatDateTime(row.first_opened_at) : row.opened_automatically ? 'Automatic' : '—' }}
            </TableCell>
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

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Users } from '@lucide/vue';
import { Card } from '@/components/ui/card';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppPagination from '@/components/common/AppPagination.vue';
import SearchInput from '@/components/common/SearchInput.vue';
import SelectInput from '@/components/common/SelectInput.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import { campaignService, type Campaign, type CampaignRecipient, type RecipientStatus } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';
import { RECIPIENT_STATUS, plural } from './campaignMeta';

/** Everyone the campaign went to, what became of their copy, and whether they opened or clicked. */
const props = defineProps<{ campaign: Campaign }>();

type Filter = RecipientStatus | 'clicked' | 'opened' | 'all';

// Null means not tracked.
const tracksClicks = computed(() => props.campaign.clicked_count !== null);
const tracksOpens = computed(() => props.campaign.opened_count !== null);

const recipients = ref<CampaignRecipient[]>([]);
const recipientsLoading = ref(true);
const recipientSearch = ref('');
const recipientStatus = ref<Filter>('all');
const recipientPage = ref(1);
const recipientLastPage = ref(1);
const recipientPerPage = ref(25);
const recipientTotal = ref(0);
const recipientFrom = ref<number | null>(null);
const recipientTo = ref<number | null>(null);

const recipientStatusOptions = computed<{ value: Filter; label: string }[]>(() => [
  { value: 'all', label: 'All' },
  ...(tracksClicks.value ? [{ value: 'clicked' as const, label: 'Clicked' }] : []),
  ...(tracksOpens.value ? [{ value: 'opened' as const, label: 'Opened' }] : []),
  ...(Object.entries(RECIPIENT_STATUS) as [RecipientStatus, { label: string }][]).map(([value, meta]) => ({ value, label: meta.label })),
]);

const recipientEmptyTitle = computed(() => {
  if (recipientSearch.value.trim() || recipientStatus.value !== 'all') return 'No recipients match';
  if (['draft', 'scheduled'].includes(props.campaign.status)) return 'The recipient list is built when the campaign is sent';
  if (props.campaign.status === 'preparing') return 'Building the recipient list…';
  return 'No recipients';
});

let recipientRequest = 0;
const loadRecipients = async (pageNumber = 1, { quiet = false } = {}) => {
  const current = ++recipientRequest;
  if (!quiet) recipientsLoading.value = true;
  try {
    const { data } = await campaignService.recipients(props.campaign.id, {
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

onMounted(() => loadRecipients());
onBeforeUnmount(() => window.clearTimeout(searchTimer));

/** Fetch the page on screen again, without the loading state. */
defineExpose({ refresh: () => loadRecipients(recipientPage.value, { quiet: true }) });
</script>
