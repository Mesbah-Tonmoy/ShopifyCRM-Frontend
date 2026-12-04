import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import echo from '@/utils/echo';
import { toast } from '@/utils/toast';
import { PushNotification } from '@/utils/pushNotification';
import { notificationService, type AppNotification, type AnnouncementNotificationData } from '@/services/notificationService';
import { announcementService } from '@/services/announcementService';

/** The pushed payload: the notification's data plus Laravel's id and type. */
type BroadcastNotification = AnnouncementNotificationData & { id: string; type: string };

/**
 * The header bell: the signed-in user's latest notifications, the unread
 * count, and the live feed from their private channel.
 */
export const useNotificationsStore = defineStore('notifications', () => {
  // Pinia runs setup stores inside the app's injection context.
  const router = useRouter();

  const items = ref<AppNotification[]>([]);
  const unreadCount = ref(0);
  const loaded = ref(false);
  const loading = ref(false);

  let channelName: string | null = null;
  // Bumped on every fetch, start and stop: a response for an older one
  // (another fetch since, or the user signed out) is dropped.
  let generation = 0;

  const hasUnread = computed(() => unreadCount.value > 0);

  const fetch = async () => {
    const current = ++generation;
    loading.value = true;
    try {
      const { data } = await notificationService.list();
      if (current !== generation) return;
      items.value = data.items;
      unreadCount.value = data.unread_count;
      loaded.value = true;
    } catch {
      // The bell is not worth an error toast; it will try again on open.
    } finally {
      if (current === generation) loading.value = false;
    }
  };

  const markRead = async (notification: AppNotification) => {
    if (notification.read_at) return;
    notification.read_at = new Date().toISOString();
    unreadCount.value = Math.max(0, unreadCount.value - 1);
    try {
      await notificationService.markRead(notification.id);
    } catch {
      await fetch();
    }
  };

  const markAllRead = async () => {
    const now = new Date().toISOString();
    items.value.forEach((item) => (item.read_at ??= now));
    unreadCount.value = 0;
    try {
      await notificationService.markAllRead();
    } catch {
      await fetch();
    }
  };

  /**
   * An update was opened on the CRM Updates page: clear it from the bell too.
   */
  const markAnnouncementRead = async (announcementId: number) => {
    const now = new Date().toISOString();
    let cleared = 0;
    items.value.forEach((item) => {
      if (item.data.announcement_id === announcementId && !item.read_at) {
        item.read_at = now;
        cleared++;
      }
    });
    unreadCount.value = Math.max(0, unreadCount.value - cleared);

    try {
      await announcementService.markRead(announcementId);
      // Older notifications beyond the loaded page may have been cleared too.
      const { data } = await notificationService.unreadCount();
      unreadCount.value = data.unread_count;
    } catch {
      // Harmless: the count corrects itself on the next fetch.
    }
  };

  const openAnnouncement = (announcementId: number) => {
    router.push({ name: 'crm-update', params: { id: announcementId } });
  };

  const receive = (payload: BroadcastNotification) => {
    if (payload.type !== 'announcement.published') return;

    const { id, type, ...data } = payload;
    if (data.test) {
      // A test send replaces the earlier one server-side; reload rather than
      // guess which of the shown ones (and how many unread) it removed.
      fetch();
    } else {
      items.value.unshift({ id, type, data, read_at: null, created_at: new Date().toISOString() });
      unreadCount.value++;
    }

    const title = data.test ? 'New CRM update (test)' : 'New CRM update';

    // Tab in the background: a desktop notification, if the user allowed them.
    if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
      const shown = PushNotification.show(title, { body: data.title, tag: `crm-update-${data.announcement_id}` });
      if (shown) {
        shown.onclick = () => {
          window.focus();
          openAnnouncement(data.announcement_id);
          shown.close();
        };
      }
      return;
    }

    toast(title, {
      description: data.title,
      duration: 10000,
      action: { label: 'View', onClick: () => openAnnouncement(data.announcement_id) },
    });
  };

  /** Start the bell for a signed-in user: load it, then listen for new ones. */
  const start = async (userId: number) => {
    const name = `App.Models.User.${userId}`;
    if (channelName === name) return;
    stop();
    channelName = name;
    echo.private(name).notification(receive);
    await fetch();
  };

  /** Signed out: stop listening and forget what was shown. */
  const stop = () => {
    generation++;
    loading.value = false;
    if (channelName) {
      echo.leave(channelName);
      channelName = null;
    }
    items.value = [];
    unreadCount.value = 0;
    loaded.value = false;
  };

  return {
    items,
    unreadCount,
    hasUnread,
    loaded,
    loading,
    fetch,
    markRead,
    markAllRead,
    markAnnouncementRead,
    openAnnouncement,
    start,
    stop,
  };
});
