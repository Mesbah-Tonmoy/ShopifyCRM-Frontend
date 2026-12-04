<script setup lang="ts">
import AppSidebar from '@/components/layout/AppSidebar.vue';
import AppHeader from '@/components/layout/AppHeader.vue';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { watch, onUnmounted } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useNotificationsStore } from '@/stores/notifications';

const authStore = useAuthStore();
const notifications = useNotificationsStore();

// The bell follows whoever is signed in; signing out (or the session ending)
// stops it, so the next user never sees the last one's notifications.
watch(
  () => authStore.user?.id,
  (id) => (id ? notifications.start(id) : notifications.stop()),
  { immediate: true },
);

onUnmounted(() => notifications.stop());
</script>

<template>
  <!-- Open/collapsed state is kept in a cookie by SidebarProvider; Ctrl/Cmd+B toggles it.
       The icon rail is widened from shadcn's 3rem so its buttons don't sit edge to edge. -->
  <SidebarProvider :style="{ '--sidebar-width-icon': '4rem' }">
    <AppSidebar />

    <SidebarInset class="h-svh overflow-hidden">
      <AppHeader />

      <!-- Page Content -->
      <div class="flex-1 overflow-y-auto bg-muted/50 p-6">
        <router-view />
      </div>
    </SidebarInset>
  </SidebarProvider>
</template>
