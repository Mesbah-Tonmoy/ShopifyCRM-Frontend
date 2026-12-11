<template>
  <div>
    <Button variant="ghost" class="-ml-3 mb-2 text-muted-foreground" @click="router.push({ name: 'campaigns' })">
      <ArrowLeft />
      Campaigns
    </Button>

    <PageHeader
      title="Do-not-email list"
      description="Addresses no campaign is sent to: unsubscribed, bounced, marked as spam, or added here. Install and board emails are not affected."
    >
      <template #actions>
        <Button v-if="canManage" @click="openAdd">
          <Plus />
          Add addresses
        </Button>
      </template>
    </PageHeader>

    <div class="mb-4 flex flex-wrap items-center gap-3">
      <SearchInput v-model="search" placeholder="Search email" container-class="w-full sm:w-72" />
      <SelectInput v-model="reason" :options="reasonOptions" select-class="w-52" />
    </div>

    <Card class="gap-0 overflow-hidden py-0">
      <Table>
        <TableHeader class="bg-muted/50">
          <TableRow>
            <TableHead class="px-6">Email</TableHead>
            <TableHead class="px-6">Reason</TableHead>
            <TableHead class="px-6">From campaign</TableHead>
            <TableHead class="px-6">Added</TableHead>
            <TableHead class="px-6"><span class="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="loading">
            <TableRow v-for="i in 5" :key="i">
              <TableCell class="px-6 py-4"><SkeletonLoader width="200px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="100px" height="20px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="140px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="110px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4" />
            </TableRow>
          </template>

          <TableEmpty v-else-if="items.length === 0" :colspan="5">
            <Empty class="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon"><MailX /></EmptyMedia>
                <EmptyTitle>{{ filtered ? 'No addresses match' : 'The list is empty' }}</EmptyTitle>
                <EmptyDescription>
                  {{ filtered ? 'Try another search or reason.' : 'Addresses land here when merchants unsubscribe, or when their mail bounces.' }}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </TableEmpty>

          <template v-else>
            <TableRow v-for="item in items" :key="item.id">
              <TableCell class="px-6 py-4 font-medium">{{ item.email }}</TableCell>
              <TableCell class="max-w-72 px-6 py-4 whitespace-normal">
                <StatusBadge :tone="SUPPRESSION_REASON[item.reason].tone">{{ SUPPRESSION_REASON[item.reason].label }}</StatusBadge>
                <span v-if="item.detail" class="mt-1 block text-xs break-words text-muted-foreground">{{ item.detail }}</span>
              </TableCell>
              <TableCell class="max-w-56 truncate px-6 py-4">
                <RouterLink
                  v-if="item.campaign"
                  :to="{ name: 'campaign-detail', params: { id: item.campaign.id } }"
                  class="text-foreground hover:text-primary hover:underline hover:underline-offset-4"
                >
                  {{ item.campaign.name }}
                </RouterLink>
                <span v-else class="text-muted-foreground">—</span>
              </TableCell>
              <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground">
                {{ formatDate(item.created_at) }}
                <span v-if="item.created_by" class="block text-xs">by {{ item.created_by.name }}</span>
              </TableCell>
              <TableCell class="px-6 py-4 text-right">
                <Button
                  v-if="canManage && item.removable"
                  variant="ghost"
                  size="icon-sm"
                  title="Remove from the list"
                  aria-label="Remove from the list"
                  class="text-destructive"
                  :disabled="removing === item.id"
                  @click="remove(item)"
                >
                  <Spinner v-if="removing === item.id" />
                  <Trash2 v-else />
                </Button>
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
        item-label="addresses"
        @update:current-page="load"
        @update:per-page="(value) => { perPage = value; load(1); }"
      />
    </Card>

    <Dialog v-model:open="addOpen">
      <DialogContent class="p-8 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add to the do-not-email list</DialogTitle>
          <DialogDescription>No campaign is sent to these addresses from now on, including campaigns already sending.</DialogDescription>
        </DialogHeader>

        <form id="suppressionAddForm" @submit.prevent="add">
          <FieldGroup>
            <Field>
              <FieldLabel for="suppression-emails">Email addresses</FieldLabel>
              <Textarea
                id="suppression-emails"
                v-model="addEmails"
                rows="6"
                class="font-mono text-xs"
                placeholder="merchant@example.com&#10;another@example.com"
              />
              <FieldDescription>One per line, or separated by commas. Up to 500 at a time.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel for="suppression-detail">Note</FieldLabel>
              <Input id="suppression-detail" v-model="addDetail" maxlength="500" placeholder="Optional, e.g. asked by phone" />
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" size="lg" class="flex-1" @click="addOpen = false">Cancel</Button>
          <Button type="submit" form="suppressionAddForm" size="lg" class="flex-1" :disabled="adding || !addEmails.trim()">
            <Spinner v-if="adding" />
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeft, MailX, Plus, Trash2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import AppPagination from '@/components/common/AppPagination.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import SearchInput from '@/components/common/SearchInput.vue';
import SelectInput from '@/components/common/SelectInput.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import { SUPPRESSION_REASON, formatCount } from '@/components/campaigns/campaignMeta';
import { campaignService, type Suppression, type SuppressionReason } from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { confirmDialog, escapeHtml } from '@/utils/confirm';
import { formatDate } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

const router = useRouter();
const authStore = useAuthStore();
const canManage = computed(() => authStore.hasPermission('campaigns.manage'));

const items = ref<Suppression[]>([]);
const counts = ref<Partial<Record<SuppressionReason, number>>>({});
const loading = ref(true);
const search = ref('');
const reason = ref<SuppressionReason | 'all'>('all');
const page = ref(1);
const lastPage = ref(1);
const perPage = ref(25);
const total = ref(0);
const rangeFrom = ref<number | null>(null);
const rangeTo = ref<number | null>(null);

const filtered = computed(() => search.value.trim() !== '' || reason.value !== 'all');

// "Bounced (12)": the counts are for the whole list, whatever the filter.
const reasonOptions = computed(() => [
  { value: 'all' as const, label: 'All reasons' },
  ...(Object.entries(SUPPRESSION_REASON) as [SuppressionReason, { label: string }][]).map(([value, meta]) => ({
    value,
    label: counts.value[value] ? `${meta.label} (${formatCount(counts.value[value]!)})` : meta.label,
  })),
]);

let request = 0;
const load = async (pageNumber = 1) => {
  const current = ++request;
  loading.value = true;
  try {
    const response = await campaignService.suppressions({
      search: search.value.trim(),
      reason: reason.value === 'all' ? undefined : reason.value,
      page: pageNumber,
      per_page: perPage.value,
    });
    if (current !== request) return;
    const { data } = response;
    items.value = data.data;
    counts.value = response.counts ?? {};
    page.value = data.current_page;
    lastPage.value = data.last_page;
    total.value = data.total;
    rangeFrom.value = data.from;
    rangeTo.value = data.to;
  } catch (error) {
    toast.error('Could not load the list', { description: errorMessage(error, 'Please try again.') });
  } finally {
    if (current === request) loading.value = false;
  }
};

let searchTimer: number | undefined;
watch(search, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => load(1), 300);
});
watch(reason, () => load(1));
onBeforeUnmount(() => window.clearTimeout(searchTimer));

/* -- Add -- */
const addOpen = ref(false);
const addEmails = ref('');
const addDetail = ref('');
const adding = ref(false);

const openAdd = () => {
  addEmails.value = '';
  addDetail.value = '';
  addOpen.value = true;
};

const add = async () => {
  adding.value = true;
  try {
    const result = await campaignService.addSuppressions(addEmails.value, addDetail.value.trim() || null);
    toast.success(result.message || 'Added', {
      description: result.invalid.length ? `Not valid, so skipped: ${result.invalid.join(', ')}` : undefined,
    });
    addOpen.value = false;
    await load(1);
  } catch (error) {
    toast.error('Could not add them', { description: errorMessage(error, 'Please check the addresses.') });
  } finally {
    adding.value = false;
  }
};

/* -- Remove -- */
const removing = ref<number | null>(null);

const remove = async (item: Suppression) => {
  const { confirmed } = await confirmDialog({
    title: 'Remove from the list?',
    html: `Campaigns can be sent to <strong>${escapeHtml(item.email)}</strong> again.`,
    confirmText: 'Remove',
    destructive: true,
  });
  if (!confirmed) return;

  removing.value = item.id;
  try {
    await campaignService.removeSuppression(item.id);
    toast.success('Removed from the list');
    await load(items.value.length === 1 && page.value > 1 ? page.value - 1 : page.value);
  } catch (error) {
    toast.error('Could not remove it', { description: errorMessage(error, 'Please try again.') });
  } finally {
    removing.value = null;
  }
};

onMounted(() => load());
</script>
