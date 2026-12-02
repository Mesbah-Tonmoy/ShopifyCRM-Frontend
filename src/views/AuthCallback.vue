<script setup lang="ts">
import { onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { LoadingIcon } from '@/components/icons';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { resumeSso, takeRememberedSsoIntent } from '@/router/redirect';

/**
 * Where Google sign-in lands. The API has already started the session (an
 * httpOnly cookie), so all that is left is to ask who is signed in.
 */
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

onMounted(async () => {
  // A portal sign-in that was waiting when the user chose Google.
  const sso = takeRememberedSsoIntent();
  const back = (error: string) => router.replace({ name: 'login', query: { error, ...(sso ? { sso } : {}) } });

  if (route.query.error) {
    back(String(route.query.error));
    return;
  }

  await authStore.fetchUser();

  if (authStore.isAuthenticated && sso) {
    resumeSso(sso);
  } else if (authStore.isAuthenticated) {
    router.replace({ name: 'dashboard' });
  } else {
    back('Sign-in could not be completed. Please try again.');
  }
});
</script>

<template>
  <div class="min-h-svh flex items-center justify-center bg-muted p-4">
    <Card class="w-full max-w-sm py-8 text-center">
      <CardHeader class="justify-items-center gap-2 px-8">
        <LoadingIcon size="xl" color-class="text-primary mb-4" />
        <CardTitle class="font-heading text-2xl font-semibold">Finalizing Sign-in</CardTitle>
        <CardDescription class="text-base">Please wait while we secure your session...</CardDescription>
      </CardHeader>
    </Card>
  </div>
</template>
