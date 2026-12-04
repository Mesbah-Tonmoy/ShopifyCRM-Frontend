<template>
  <div class="mx-auto max-w-4xl">
    <PageHeader title="CRM Updates" description="New features and changes in the CRM, newest first.">
      <template #actions>
        <Button v-if="authStore.isSuperAdmin" variant="outline" @click="router.push({ name: 'announcement-edit', params: { id: 'new' } })">
          <Plus />
          New announcement
        </Button>
        <Button v-if="hasUnread" variant="outline" @click="markAllRead">
          <CheckCheck />
          Mark all as read
        </Button>
      </template>
    </PageHeader>

    <div class="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
      <Button
        v-for="filter in filters"
        :key="filter.value"
        size="sm"
        :variant="category === filter.value ? 'default' : 'outline'"
        :aria-pressed="category === filter.value"
        @click="category = filter.value"
      >
        {{ filter.label }}
      </Button>
    </div>

    <div v-if="loading && updates.length === 0" class="flex flex-col gap-4">
      <Card v-for="i in 3" :key="i" class="flex-row gap-5 p-5">
        <SkeletonLoader width="112px" height="112px" class="shrink-0 rounded-xl" />
        <div class="flex flex-1 flex-col gap-3">
          <SkeletonLoader width="140px" height="18px" />
          <SkeletonLoader width="60%" height="22px" />
          <SkeletonLoader width="90%" height="16px" />
        </div>
      </Card>
    </div>

    <Empty v-else-if="updates.length === 0" class="rounded-2xl border bg-card py-14">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Rocket /></EmptyMedia>
        <EmptyTitle>No updates yet</EmptyTitle>
        <EmptyDescription>
          {{ category ? 'Nothing in this category yet.' : 'New CRM features will show up here.' }}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>

    <div v-else class="flex flex-col gap-4">
      <RouterLink
        v-for="update in updates"
        :key="update.id"
        :to="{ name: 'crm-update', params: { id: update.id } }"
        :class="cn(
          'group flex flex-wrap gap-5 rounded-2xl border bg-card p-5 text-card-foreground shadow-xs transition-colors hover:border-ring/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:flex-nowrap',
          update.is_unread && 'shadow-[inset_3px_0_0_var(--primary)]',
        )"
      >
        <img
          v-if="update.image_url"
          :src="update.image_url"
          alt=""
          class="size-28 shrink-0 rounded-xl border object-cover"
        />
        <span
          v-else
          :class="cn('flex size-28 shrink-0 items-center justify-center rounded-xl [&_svg]:size-9 [&_svg]:stroke-[1.6]', categoryTileClass(update.category))"
        >
          <CategoryIcon :category="update.category" />
        </span>

        <span class="flex min-w-0 flex-1 basis-72 flex-col gap-2">
          <span class="flex flex-wrap items-center gap-2">
            <CategoryBadge :category="update.category" :label="update.category_label" />
            <span class="text-sm text-muted-foreground">{{ formatDate(update.published_at) }}</span>
            <Badge v-if="update.is_unread">New</Badge>
          </span>
          <span class="font-heading text-lg font-semibold leading-snug">{{ update.title }}</span>
          <span class="text-sm leading-relaxed text-muted-foreground">{{ update.excerpt }}</span>
          <span class="text-sm font-semibold text-primary group-hover:underline group-hover:underline-offset-4">Read more →</span>
        </span>
      </RouterLink>

      <div v-if="hasMore" class="flex justify-center pt-2">
        <Button variant="outline" :disabled="loading" @click="load(page + 1)">
          <Spinner v-if="loading" />
          Show older updates
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { CheckCheck, Plus, Rocket } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import PageHeader from '@/components/common/PageHeader.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import CategoryBadge from '@/components/updates/CategoryBadge.vue';
import CategoryIcon from '@/components/updates/CategoryIcon.vue';
import { ANNOUNCEMENT_CATEGORIES, categoryTileClass } from '@/components/updates/announcementMeta';
import { useAuthStore } from '@/stores/auth';
import { useNotificationsStore } from '@/stores/notifications';
import { announcementService, type Announcement, type AnnouncementCategory } from '@/services/announcementService';
import { formatDate } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

const router = useRouter();
const authStore = useAuthStore();
const notifications = useNotificationsStore();

const updates = ref<Announcement[]>([]);
const loading = ref(false);
const page = ref(1);
const lastPage = ref(1);
const category = ref<AnnouncementCategory | ''>('');

const filters = [{ value: '' as const, label: 'All' }, ...ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c.value, label: c.plural }))];

const hasMore = computed(() => page.value < lastPage.value);
const hasUnread = computed(() => notifications.hasUnread || updates.value.some((u) => u.is_unread));

// Only the latest request may fill the list: switching category while a page
// is loading must not show (or append) the old category's results.
let requestId = 0;

const load = async (pageNumber = 1) => {
  const current = ++requestId;
  loading.value = true;
  try {
    const { data } = await announcementService.list({ page: pageNumber, per_page: 20, category: category.value || undefined });
    if (current !== requestId) return;
    updates.value = pageNumber === 1 ? data.data : [...updates.value, ...data.data];
    page.value = data.current_page;
    lastPage.value = data.last_page;
  } catch (error) {
    if (current === requestId) toast.error('Could not load CRM updates', { description: errorMessage(error, 'Please try again.') });
  } finally {
    if (current === requestId) loading.value = false;
  }
};

const markAllRead = async () => {
  await notifications.markAllRead();
  updates.value.forEach((u) => (u.is_unread = false));
};

watch(category, () => load(1));

// A new update arrived while the page is open: show it. (Not the bell's first
// load, which only catches up with what this page already fetched.)
watch(
  () => [notifications.unreadCount, notifications.loaded] as const,
  ([now, isLoaded], [before, wasLoaded]) => {
    if (wasLoaded && isLoaded && now > before) load(1);
  },
);

onMounted(() => load(1));
</script>
