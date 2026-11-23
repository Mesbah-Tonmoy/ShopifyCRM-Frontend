<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { LogOut, Monitor, MonitorSmartphone, Smartphone } from '@lucide/vue';
import { accountService, type ActiveSession } from '@/services/accountService';
import { formatRelative } from '@/utils/date';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import { confirmDialog } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

const sessions = ref<ActiveSession[]>([]);
const supported = ref(true);
const loading = ref(true);
const authStore = useAuthStore();
const busy = ref<string | null>(null);

const load = async () => {
  try {
    const { data } = await accountService.sessions();
    supported.value = data.supported;
    sessions.value = data.sessions;
  } catch (err) {
    toast.error(errorMessage(err, 'Could not load your sessions.'));
  } finally {
    loading.value = false;
  }
};

onMounted(load);
// A password change on this page signs the other devices out.
watch(() => authStore.user, load);

const revoke = async (session: ActiveSession) => {
  busy.value = session.id;
  try {
    await accountService.revokeSession(session.id);
    toast.success(`Signed out of ${session.device.label}.`);
    await load();
  } catch (err) {
    toast.error(errorMessage(err, 'Could not sign that device out.'));
  } finally {
    busy.value = null;
  }
};

const revokeOthers = async () => {
  const { confirmed } = await confirmDialog({
    title: 'Sign out everywhere else?',
    description: 'Every other browser and device signed in to your account will need to sign in again.',
    confirmText: 'Sign out others',
    destructive: true,
  });
  if (!confirmed) return;

  busy.value = 'others';
  try {
    await accountService.revokeOtherSessions();
    toast.success('Signed out of every other device.');
    await load();
  } catch (err) {
    toast.error(errorMessage(err, 'Could not sign other devices out.'));
  } finally {
    busy.value = null;
  }
};
</script>

<template>
  <Card>
    <CardHeader>
      <div class="flex items-start gap-3">
        <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <MonitorSmartphone class="size-5" />
        </div>
        <div>
          <CardTitle class="font-semibold">Where you're signed in</CardTitle>
          <CardDescription class="mt-1">Don't recognise a device? Sign it out and change your password.</CardDescription>
        </div>
      </div>
      <CardAction v-if="sessions.length > 1" class="ml-4">
        <Button variant="outline" size="sm" :disabled="busy === 'others'" @click="revokeOthers">
          <Spinner v-if="busy === 'others'" />
          <LogOut v-else />
          Sign out others
        </Button>
      </CardAction>
    </CardHeader>

    <CardContent>
      <div v-if="loading" class="flex flex-col gap-3">
        <SkeletonLoader v-for="i in 2" :key="i" height="48px" custom-class="rounded-lg" />
      </div>

      <p v-else-if="!supported" class="text-sm text-muted-foreground">
        Session listing needs the database session driver (SESSION_DRIVER=database).
      </p>

      <ul v-else class="divide-y">
        <li v-for="session in sessions" :key="session.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <Smartphone v-if="session.device.is_mobile" class="size-5 shrink-0 text-muted-foreground" />
          <Monitor v-else class="size-5 shrink-0 text-muted-foreground" />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2 text-sm font-medium">
              {{ session.device.label }}
              <StatusBadge v-if="session.is_current" tone="success" dot>This device</StatusBadge>
            </div>
            <div class="text-xs text-muted-foreground">
              {{ session.ip_address || 'Unknown IP' }} ·
              {{ session.is_current ? 'Active now' : `Last active ${formatRelative(session.last_active_at)}` }}
            </div>
          </div>
          <Button
            v-if="!session.is_current"
            variant="ghost"
            size="sm"
            :disabled="busy === session.id"
            @click="revoke(session)"
          >
            <Spinner v-if="busy === session.id" />
            Sign out
          </Button>
        </li>
      </ul>
      <p v-if="supported && sessions.length > 1" class="mt-4 text-xs text-muted-foreground">
        Signing a device out also turns off "Remember me" on your other devices; they stay signed in until their session ends.
      </p>
    </CardContent>
  </Card>
</template>
