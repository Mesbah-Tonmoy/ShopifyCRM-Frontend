<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Button } from '@/components/ui/button';
import AuthShell from '@/components/auth/AuthShell.vue';
import { useAuthStore } from '@/stores/auth';
import { portalService } from '@/services/portalService';

/**
 * Where /oauth/authorize sends someone who is signed in to the CRM but may
 * not use the portal they came from. No code was issued; the attempt is in
 * the portal sign-in log. The portal's name is looked up, not taken from
 * the URL, so a crafted link cannot put words on this page.
 */
const route = useRoute();
const authStore = useAuthStore();
const portalName = ref<string | null>(null);

onMounted(async () => {
  const key = typeof route.query.portal === 'string' ? route.query.portal : '';
  if (!/^[a-z][a-z0-9_]{1,31}$/.test(key)) return;

  try {
    portalName.value = (await portalService.getSummary(key)).data.name;
  } catch {
    // Unknown or removed portal: the generic wording below.
  }
});
</script>

<template>
  <AuthShell :title="portalName ? `You don't have access to ${portalName}` : `You don't have access to this portal`">
    <template #description>
      You're signed in as <span class="font-medium text-foreground">{{ authStore.user?.email }}</span>, but an admin hasn't given your account access to this portal.
    </template>

    <Button as-child size="lg" class="w-full">
      <RouterLink :to="{ name: 'dashboard' }">Back to dashboard</RouterLink>
    </Button>
  </AuthShell>
</template>
