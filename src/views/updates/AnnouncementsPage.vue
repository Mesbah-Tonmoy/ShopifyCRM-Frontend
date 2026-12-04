<template>
  <div>
    <PageHeader
      title="Announcements"
      description="Write CRM updates and notify your team. Published updates appear on CRM Updates and in everyone's bell."
    >
      <template #actions>
        <Button @click="router.push({ name: 'announcement-edit', params: { id: 'new' } })">
          <Plus />
          New announcement
        </Button>
      </template>
    </PageHeader>

    <Card class="gap-0 overflow-hidden py-0">
      <Table>
        <TableHeader class="bg-muted/50">
          <TableRow>
            <TableHead class="px-6">Title</TableHead>
            <TableHead class="px-6">Category</TableHead>
            <TableHead class="px-6">Status</TableHead>
            <TableHead class="px-6">Audience</TableHead>
            <TableHead class="px-6">Read</TableHead>
            <TableHead class="px-6">Published</TableHead>
            <TableHead class="px-6"><span class="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="loading">
            <TableRow v-for="i in 4" :key="i">
              <TableCell class="px-6 py-4"><SkeletonLoader width="220px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="90px" height="20px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="70px" height="20px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="80px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="110px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4"><SkeletonLoader width="90px" height="16px" /></TableCell>
              <TableCell class="px-6 py-4" />
            </TableRow>
          </template>

          <TableEmpty v-else-if="announcements.length === 0" :colspan="7">
            <Empty class="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Megaphone /></EmptyMedia>
                <EmptyTitle>No announcements yet</EmptyTitle>
                <EmptyDescription>Write the first one to tell the team what's new in the CRM.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </TableEmpty>

          <template v-else>
            <TableRow v-for="item in announcements" :key="item.id">
              <TableCell class="max-w-sm px-6 py-4 whitespace-normal">
                <RouterLink
                  :to="{ name: 'announcement-edit', params: { id: item.id } }"
                  class="font-medium text-foreground hover:text-primary hover:underline hover:underline-offset-4"
                >
                  {{ item.title }}
                </RouterLink>
                <span v-if="item.status === 'published' && item.send_email" class="block text-xs text-muted-foreground">
                  Bell + email
                </span>
              </TableCell>
              <TableCell class="px-6 py-4">
                <CategoryBadge :category="item.category" :label="item.category_label" />
              </TableCell>
              <TableCell class="px-6 py-4">
                <StatusBadge :tone="item.status === 'published' ? 'success' : 'neutral'" dot>
                  {{ item.status === 'published' ? 'Published' : 'Draft' }}
                </StatusBadge>
              </TableCell>
              <TableCell class="px-6 py-4 text-muted-foreground">{{ audienceText(item) }}</TableCell>
              <TableCell class="px-6 py-4">
                <span v-if="item.status === 'published' && item.recipients_count" class="flex items-center gap-2.5">
                  <span class="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                    <span class="block h-full rounded-full bg-primary" :style="{ width: `${readPercent(item)}%` }" />
                  </span>
                  <span class="text-xs whitespace-nowrap text-muted-foreground">
                    {{ item.read_count ?? 0 }} of {{ item.recipients_count ?? 0 }} read
                  </span>
                </span>
                <span v-else-if="item.status === 'published'" class="text-xs text-muted-foreground" title="Published without notifying anyone">
                  No one notified
                </span>
                <span v-else class="text-muted-foreground">—</span>
              </TableCell>
              <TableCell class="px-6 py-4 whitespace-nowrap text-muted-foreground">{{ formatDate(item.published_at, '—') }}</TableCell>
              <TableCell class="px-6 py-4 text-right">
                <div class="flex justify-end gap-1">
                  <Button
                    v-if="item.status === 'published'"
                    variant="ghost"
                    size="icon-sm"
                    title="View on CRM Updates"
                    aria-label="View on CRM Updates"
                    @click="router.push({ name: 'crm-update', params: { id: item.id } })"
                  >
                    <Eye />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="Edit"
                    aria-label="Edit"
                    @click="router.push({ name: 'announcement-edit', params: { id: item.id } })"
                  >
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" title="Delete" aria-label="Delete" class="text-destructive" @click="remove(item)">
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
        item-label="announcements"
        @update:current-page="load"
        @update:per-page="(value) => { perPage = value; load(1); }"
      />
    </Card>

  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Eye, Megaphone, Pencil, Plus, Trash2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppPagination from '@/components/common/AppPagination.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import CategoryBadge from '@/components/updates/CategoryBadge.vue';
import { audienceLabel } from '@/components/updates/announcementMeta';
import { aclService } from '@/services/aclService';
import { announcementService, type Announcement } from '@/services/announcementService';
import { confirmDialog, escapeHtml } from '@/utils/confirm';
import { formatDate } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

const router = useRouter();

const announcements = ref<Announcement[]>([]);
const roleNames = ref<Record<number, string>>({});
const loading = ref(true);
const page = ref(1);
const lastPage = ref(1);
const perPage = ref(15);
const total = ref(0);
const rangeFrom = ref<number | null>(null);
const rangeTo = ref<number | null>(null);

const load = async (pageNumber = 1) => {
  loading.value = true;
  try {
    const { data } = await announcementService.list({ status: 'all', page: pageNumber, per_page: perPage.value });
    announcements.value = data.data;
    page.value = data.current_page;
    lastPage.value = data.last_page;
    total.value = data.total;
    rangeFrom.value = data.from;
    rangeTo.value = data.to;
  } catch (error) {
    toast.error('Could not load announcements', { description: errorMessage(error, 'Please try again.') });
  } finally {
    loading.value = false;
  }
};

const loadRoles = async () => {
  try {
    const { data } = await aclService.getRoles();
    roleNames.value = Object.fromEntries(data.map((role) => [role.id, role.name]));
  } catch {
    // Only the audience column's role names depend on it.
  }
};

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const audienceText = (item: Announcement) => upperFirst(audienceLabel(item.audience, roleNames.value));

const readPercent = (item: Announcement) =>
  item.recipients_count ? Math.round(((item.read_count ?? 0) / item.recipients_count) * 100) : 0;

const remove = async (item: Announcement) => {
  const { confirmed } = await confirmDialog({
    title: 'Delete this announcement?',
    html:
      `<strong>${escapeHtml(item.title)}</strong> will be removed` +
      (item.status === 'published' ? ' from CRM Updates and from everyone\'s bell.' : '.'),
    confirmText: 'Delete',
    destructive: true,
  });
  if (!confirmed) return;

  try {
    await announcementService.delete(item.id);
    toast.success('Announcement deleted');
    await load(announcements.value.length === 1 && page.value > 1 ? page.value - 1 : page.value);
  } catch (error) {
    toast.error('Could not delete it', { description: errorMessage(error, 'Please try again.') });
  }
};

onMounted(() => {
  load();
  loadRoles();
});
</script>
