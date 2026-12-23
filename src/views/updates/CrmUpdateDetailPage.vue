<template>
  <article class="mx-auto max-w-3xl">
    <div class="mb-4 flex items-center justify-between gap-3">
      <Button variant="ghost" class="-ml-3 text-muted-foreground" @click="router.push({ name: 'crm-updates' })">
        <ArrowLeft />
        All updates
      </Button>
      <Button
        v-if="authStore.isSuperAdmin && update"
        variant="outline"
        size="sm"
        @click="router.push({ name: 'announcement-edit', params: { id: update.id } })"
      >
        <Pencil />
        Edit
      </Button>
    </div>

    <div v-if="loading" class="flex flex-col gap-4">
      <SkeletonLoader width="180px" height="20px" />
      <SkeletonLoader width="70%" height="34px" />
      <SkeletonLoader width="100%" height="220px" class="rounded-2xl" />
      <SkeletonLoader width="100%" height="16px" />
      <SkeletonLoader width="85%" height="16px" />
    </div>

    <Empty v-else-if="!update" class="rounded-2xl border bg-card py-14">
      <EmptyHeader>
        <EmptyTitle>Update not found</EmptyTitle>
        <EmptyDescription>It may have been removed.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <Card v-else class="gap-6 p-6 sm:p-8">
      <div class="flex flex-wrap items-center gap-2">
        <CategoryBadge :category="update.category" :label="update.category_label" />
        <StatusBadge v-if="update.status === 'draft'" tone="warning">Draft preview</StatusBadge>
        <span class="text-sm text-muted-foreground">
          {{ update.published_at ? formatDate(update.published_at) : 'Not published yet' }}
        </span>
      </div>

      <h1 class="font-heading text-3xl font-semibold leading-tight tracking-tight">{{ update.title }}</h1>

      <img v-if="update.image_url" :src="update.image_url" alt="" class="w-full rounded-xl border object-cover" />

      <!-- Both are sanitised server-side (Announcement::cleanBody) before they are stored. -->
      <div v-if="update.body_mode === 'code'" class="overflow-hidden rounded-xl border">
        <HtmlFrame :html="update.body_html" :title="update.title" @link="followBodyLink" />
      </div>
      <div v-else class="rich-text" @click="followBodyLink" v-html="update.body_html" />

      <div v-if="update.link_url">
        <Button as-child>
          <RouterLink v-if="isInternal(update.link_url)" :to="update.link_url">
            {{ update.link_label || 'Try it' }}
            <ArrowRight />
          </RouterLink>
          <a v-else :href="update.link_url" target="_blank" rel="noopener noreferrer">
            {{ update.link_label || 'Learn more' }}
            <ExternalLink />
          </a>
        </Button>
      </div>
    </Card>
  </article>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, ArrowRight, ExternalLink, Pencil } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import HtmlFrame from '@/components/common/HtmlFrame.vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import CategoryBadge from '@/components/updates/CategoryBadge.vue';
import { useAuthStore } from '@/stores/auth';
import { useNotificationsStore } from '@/stores/notifications';
import { announcementService, type Announcement } from '@/services/announcementService';
import { formatDate } from '@/utils/date';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const notifications = useNotificationsStore();

const update = ref<Announcement | null>(null);
const loading = ref(true);

/** A CRM path stays in the app; anything else opens in a new tab. */
const isInternal = (url: string) => url.startsWith('/') && !url.startsWith('//');

/** A CRM path inside the body opens in the app, not in a new tab. */
const followBodyLink = (event: MouseEvent) => {
  const link = (event.target as HTMLElement).closest('a');
  const href = link?.getAttribute('href');
  if (!href || !isInternal(href) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  router.push(href);
};

const load = async (id: string) => {
  loading.value = true;
  try {
    const { data } = await announcementService.get(id);
    update.value = data;
    // Opening it counts as reading it, here and in the bell.
    if (data.is_unread) notifications.markAnnouncementRead(data.id);
  } catch {
    update.value = null;
  } finally {
    loading.value = false;
  }
};

watch(() => route.params.id as string, (id) => id && load(id), { immediate: true });
</script>
