import { onBeforeUnmount, onMounted, type Ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { confirmDialog } from '@/utils/confirm';

/**
 * Warn before leaving a form with unsaved changes: the browser's own prompt
 * on reload or tab close, and a confirm dialog on in-app navigation.
 *
 * `skip` lets a page leave without asking, e.g. while it is saving or right
 * after a successful send that navigates away.
 */
export function useLeaveGuard(dirty: Readonly<Ref<boolean>>, options: { description: string; skip?: () => boolean }) {
  const warnOnUnload = (event: BeforeUnloadEvent) => {
    if (dirty.value) event.preventDefault();
  };

  onMounted(() => window.addEventListener('beforeunload', warnOnUnload));
  onBeforeUnmount(() => window.removeEventListener('beforeunload', warnOnUnload));

  onBeforeRouteLeave(async () => {
    if (!dirty.value || options.skip?.()) return true;
    const { confirmed } = await confirmDialog({
      title: 'Leave without saving?',
      description: options.description,
      confirmText: 'Leave',
      cancelText: 'Stay',
      destructive: true,
    });
    return confirmed;
  });
}
