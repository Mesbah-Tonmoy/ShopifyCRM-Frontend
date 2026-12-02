import { defineStore } from 'pinia';
import { ref } from 'vue';
import { portalService, type MyPortal } from '@/services/portalService';
import { useAuthStore } from '@/stores/auth';

/**
 * The portals the signed-in user can open: shared by the dashboard's
 * "My Portals" and the sidebar's "Portals" group, so they load it once.
 */
export const useMyPortalsStore = defineStore('myPortals', () => {
  const portals = ref<MyPortal[]>([]);
  /** Whose list this is: signing in as someone else must not show the last user's portals. */
  let loadedFor: number | null = null;
  let request: Promise<void> | null = null;

  /** Loads once per signed-in user; pass `force` after a change (e.g. the registry). */
  const fetchPortals = (force = false): Promise<void> => {
    const userId = useAuthStore().user?.id ?? null;
    if (!force && userId !== null && loadedFor === userId) return Promise.resolve();

    request ??= (async () => {
      try {
        portals.value = (await portalService.getMine()).data;
        loadedFor = userId;
      } catch {
        // Not fatal: the CRM works without the portal list.
        portals.value = [];
        loadedFor = null;
      } finally {
        request = null;
      }
    })();

    return request;
  };

  return { portals, fetchPortals };
});
