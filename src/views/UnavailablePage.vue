<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CloudOff, RefreshCw } from '@lucide/vue';
import { safeRedirect } from '@/router/redirect';
import { useAuthStore } from '@/stores/auth';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Shown when the API could not say who is signed in (a server error or a
 * dropped connection). Not a sign-out: the session is untouched, so trying
 * again usually lands the user straight back where they were going.
 */
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const retrying = ref(false);

const retry = async () => {
  retrying.value = true;
  try {
    // The router guard asks the API again on the way through.
    await router.replace(safeRedirect(route.query.redirect));
  } finally {
    retrying.value = false;
  }
};
</script>

<template>
  <div class="flex min-h-svh items-center justify-center bg-muted p-4">
    <Card class="w-full max-w-sm py-8 text-center">
      <CardHeader class="justify-items-center gap-2 px-8">
        <div class="mb-2 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <CloudOff class="size-6" />
        </div>
        <CardTitle class="font-heading text-2xl font-semibold">We couldn't load your account</CardTitle>
        <CardDescription class="text-base">
          The CRM had a problem on our side. You're still signed in — try again in a moment.
        </CardDescription>
      </CardHeader>
      <CardContent class="px-8">
        <Button size="lg" class="w-full" :disabled="retrying" @click="retry">
          <Spinner v-if="retrying" />
          <RefreshCw v-else />
          {{ retrying ? 'Trying again...' : 'Try again' }}
        </Button>
        <p v-if="authStore.unavailable && !retrying" class="mt-3 text-xs text-muted-foreground">
          If this keeps happening, let an administrator know.
        </p>
      </CardContent>
    </Card>
  </div>
</template>
