<template>
  <Card class="gap-0 overflow-hidden py-0">
    <div class="flex flex-wrap items-center gap-3 border-b px-6 py-4">
      <div class="mr-auto min-w-0">
        <h2 class="font-heading text-base font-semibold">All activity</h2>
        <p class="text-sm text-muted-foreground">{{ loading ? 'Loading…' : plural(page?.total ?? 0, mode === 'each' ? 'click' : 'store') }}</p>
      </div>
      <Button variant="outline" :disabled="exporting || !page?.total" @click="exportCsv">
        <Spinner v-if="exporting" />
        <Download v-else />
        Export CSV
      </Button>
    </div>
    <div class="flex flex-wrap items-center gap-3 border-b px-6 py-4">
      <Tabs v-model="mode">
        <TabsList aria-label="Show">
          <TabsTrigger value="each">Every click</TabsTrigger>
          <TabsTrigger value="store">By store</TabsTrigger>
        </TabsList>
      </Tabs>
      <SelectInput v-model="link" :options="linkOptions" select-class="w-52" />
      <SearchInput v-model="search" placeholder="Search store or email" container-class="w-full sm:w-64" />
    </div>

    <Table>
      <TableHeader class="bg-muted/50">
        <TableRow>
          <TableHead v-for="column in columns" :key="column" class="px-6">{{ column }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <template v-if="loading">
          <TableRow v-for="i in 5" :key="i">
            <TableCell v-for="column in columns" :key="column" class="px-6 py-4"><SkeletonLoader width="120px" height="16px" /></TableCell>
          </TableRow>
        </template>
        <TableEmpty v-else-if="!rows.length" :colspan="columns.length">
          <Empty class="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon"><MousePointerClick /></EmptyMedia>
              <EmptyTitle>{{ search.trim() || link !== 'all' ? 'No clicks match' : 'No clicks yet' }}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        </TableEmpty>
        <template v-else>
          <TableRow v-for="row in rows" :key="row.id">
            <TableCell v-if="'occurred_at' in row" class="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">{{ formatDateTime(row.occurred_at) }}</TableCell>
            <TableCell class="max-w-56 truncate px-6 py-4 font-medium">{{ row.store_name || row.store_url || '—' }}</TableCell>
            <TableCell class="px-6 py-4 text-muted-foreground">{{ row.email }}</TableCell>
            <TableCell class="max-w-64 truncate px-6 py-4">{{ row.link }}</TableCell>
            <template v-if="'clicks' in row">
              <TableCell class="px-6 py-4 tabular-nums">{{ formatCount(row.clicks) }}</TableCell>
              <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground">{{ formatDateTime(row.first_at) }}</TableCell>
              <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground">{{ row.clicks > 1 ? formatDateTime(row.last_at) : '—' }}</TableCell>
            </template>
          </TableRow>
        </template>
      </TableBody>
    </Table>
    <AppPagination
      v-if="!loading && page && page.total > 0"
      :current-page="page.current_page"
      :last-page="page.last_page"
      :per-page="perPage"
      :total="page.total"
      :from="page.from"
      :to="page.to"
      :item-label="mode === 'each' ? 'clicks' : 'stores'"
      @update:current-page="(value) => load(value)"
      @update:per-page="(value) => { perPage = value; load(1); }"
    />
  </Card>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Download, MousePointerClick } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppPagination from '@/components/common/AppPagination.vue';
import SearchInput from '@/components/common/SearchInput.vue';
import SelectInput from '@/components/common/SelectInput.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import { campaignService, type LinkClick, type LinkStore, type ReportLink } from '@/services/campaignService';
import type { PaginatedResponse } from '@/types';
import { formatDateTime } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { saveBlob } from '@/utils/export';
import { toast } from '@/utils/toast';
import { formatCount, plural } from './campaignMeta';

/** Who clicked what, and when: every click, or summed up per store. */
const props = defineProps<{ campaignId: number; links: ReportLink[] }>();
/** A link's id, 'unsubscribe' or 'all'. */
const link = defineModel<string>('link', { required: true });
const mode = defineModel<string>('mode', { required: true });

const linkOptions = computed(() => [
  { value: 'all', label: 'All links' },
  ...props.links.map((item) => ({ value: String(item.id), label: item.label })),
  { value: 'unsubscribe', label: 'Unsubscribe link' },
]);

const columns = computed(() =>
  mode.value === 'each' ? ['When', 'Store', 'Email', 'Link'] : ['Store', 'Email', 'Link', 'Clicks', 'First click', 'Last click'],
);

const page = ref<PaginatedResponse<LinkClick | LinkStore> | null>(null);
const rows = computed(() => page.value?.data ?? []);
const loading = ref(true);
const perPage = ref(25);
const search = ref('');

const filters = () => ({ link: link.value === 'all' ? undefined : link.value, search: search.value.trim() });

let request = 0;
const load = async (pageNumber = 1) => {
  const current = ++request;
  loading.value = true;
  try {
    const query = { ...filters(), page: pageNumber, per_page: perPage.value };
    const { data } = mode.value === 'each'
      ? await campaignService.linkClicks(props.campaignId, query)
      : await campaignService.linkStores(props.campaignId, query);
    if (current === request) page.value = data;
  } catch (error) {
    if (current === request) toast.error('Could not load the activity', { description: errorMessage(error, 'Please try again.') });
  } finally {
    if (current === request) loading.value = false;
  }
};

let searchTimer: number | undefined;
watch(search, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => load(1), 300);
});
watch([mode, link], () => load(1));
onMounted(() => load(1));
onBeforeUnmount(() => window.clearTimeout(searchTimer));

const exporting = ref(false);
const exportCsv = async () => {
  exporting.value = true;
  try {
    const { blob, filename } = await campaignService.exportLinkActivity(props.campaignId, { ...filters(), mode: mode.value === 'store' ? 'store' : 'each' });
    saveBlob(blob, filename);
  } catch (error) {
    toast.error('Could not export', { description: errorMessage(error, 'Please try again.') });
  } finally {
    exporting.value = false;
  }
};
</script>
