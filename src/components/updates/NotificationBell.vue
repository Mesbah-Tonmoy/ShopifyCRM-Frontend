<template>
  <DropdownMenu v-model:open="open">
    <DropdownMenuTrigger as-child>
      <Button
        variant="ghost"
        size="icon-sm"
        class="relative"
        title="Notifications"
        :aria-label="store.hasUnread ? `Notifications, ${store.unreadCount} unread` : 'Notifications'"
      >
        <Bell />
        <span
          v-if="store.hasUnread"
          class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground ring-2 ring-background"
        >
          {{ store.unreadCount > 99 ? '99+' : store.unreadCount }}
        </span>
      </Button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" class="w-[min(24rem,calc(100vw-1.5rem))] p-0">
      <div class="flex items-center gap-2 border-b px-4 py-3">
        <span class="text-sm font-semibold">Notifications</span>
        <StatusBadge v-if="store.hasUnread" tone="success">{{ store.unreadCount }} new</StatusBadge>
        <DropdownMenuItem
          v-if="store.hasUnread"
          class="ml-auto h-6 gap-1 rounded-md px-2.5 py-0 text-xs text-muted-foreground [&_svg:not([class*=size-])]:size-3"
          @select.prevent="store.markAllRead()"
        >
          <CheckCheck />
          Mark all as read
        </DropdownMenuItem>
      </div>

      <div class="max-h-[min(24rem,60vh)] overflow-y-auto">
        <div v-if="store.loading && !store.loaded" class="flex justify-center py-10">
          <Spinner />
        </div>

        <p v-else-if="store.items.length === 0" class="px-4 py-10 text-center text-sm text-muted-foreground">
          You're all caught up.
        </p>

        <DropdownMenuItem
          v-for="item in store.items"
          v-else
          :key="item.id"
          class="items-start gap-3 rounded-none border-b px-4 py-3 last:border-b-0"
          @select="openItem(item)"
        >
          <NotificationItem
            :category="item.data.category"
            :category-label="item.data.category_label"
            :title="item.data.title"
            :summary="item.data.summary"
            :time="formatRelative(item.created_at)"
            :unread="!item.read_at"
            :test="item.data.test"
          />
        </DropdownMenuItem>
      </div>

      <div class="border-t p-1">
        <DropdownMenuItem class="justify-center" @select="router.push({ name: 'crm-updates' })">
          View all CRM updates
        </DropdownMenuItem>
      </div>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Bell, CheckCheck } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import StatusBadge from '@/components/common/StatusBadge.vue';
import NotificationItem from '@/components/updates/NotificationItem.vue';
import { useNotificationsStore } from '@/stores/notifications';
import type { AppNotification } from '@/services/notificationService';
import { formatRelative } from '@/utils/date';

const route = useRoute();
const router = useRouter();
const store = useNotificationsStore();
const open = ref(false);

// Refresh on open: cheap, and catches anything missed while the socket was down.
watch(open, (isOpen) => {
  if (isOpen) store.fetch();
});

// The update's page marks it read on open; only when it is already that page
// (no navigation happens) is it marked read here.
const openItem = (item: AppNotification) => {
  const id = item.data.announcement_id;
  if (route.name === 'crm-update' && Number(route.params.id) === id) {
    store.markAnnouncementRead(id);
    return;
  }
  router.push({ name: 'crm-update', params: { id } });
};
</script>
