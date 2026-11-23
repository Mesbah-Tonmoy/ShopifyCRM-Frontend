<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { History } from '@lucide/vue';
import { accountService, type AccountEvent } from '@/services/accountService';
import { formatDateTime } from '@/utils/date';
import type { Tone } from '@/lib/tones';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';

const events = ref<AccountEvent[]>([]);
const loading = ref(true);
const authStore = useAuthStore();

/** Plain-English label and tone for each audit event. */
const EVENTS: Record<string, { label: string; tone: Tone }> = {
  login: { label: 'Signed in', tone: 'success' },
  login_failed: { label: 'Failed sign-in', tone: 'danger' },
  login_locked: { label: 'Sign-in locked', tone: 'danger' },
  logout: { label: 'Signed out', tone: 'neutral' },
  two_factor_challenged: { label: 'Code requested', tone: 'neutral' },
  two_factor_failed: { label: 'Wrong code', tone: 'warning' },
  two_factor_enabled: { label: '2-step turned on', tone: 'success' },
  two_factor_disabled: { label: '2-step turned off', tone: 'warning' },
  recovery_code_used: { label: 'Recovery code used', tone: 'warning' },
  recovery_codes_regenerated: { label: 'New recovery codes', tone: 'info' },
  invite_sent: { label: 'Invite sent', tone: 'info' },
  invite_accepted: { label: 'Invite accepted', tone: 'success' },
  password_reset_requested: { label: 'Reset link requested', tone: 'info' },
  password_reset: { label: 'Password reset', tone: 'warning' },
  password_changed: { label: 'Password changed', tone: 'info' },
  session_revoked: { label: 'Device signed out', tone: 'neutral' },
  other_sessions_revoked: { label: 'Other devices signed out', tone: 'neutral' },
  email_changed: { label: 'Email changed', tone: 'warning' },
};

const describe = (event: AccountEvent) => EVENTS[event.event] ?? { label: event.event, tone: 'neutral' as Tone };

const detail = (event: AccountEvent): string => {
  const via = event.metadata?.via;
  if (via === 'google') return 'with Google';
  if (typeof via === 'string' && via.startsWith('password+')) return 'with password and code';
  if (event.by_someone_else) return 'by an administrator';
  return '';
};

const load = async () => {
  try {
    events.value = (await accountService.activity()).data;
  } finally {
    loading.value = false;
  }
};

onMounted(load);
// Account changes made on this page (2FA, password) are new events.
watch(() => authStore.user, load);
</script>

<template>
  <Card class="gap-0 pb-0">
    <CardHeader class="pb-6">
      <div class="flex items-start gap-3">
        <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <History class="size-5" />
        </div>
        <div>
          <CardTitle class="font-semibold">Recent activity</CardTitle>
          <CardDescription class="mt-1">The last 25 security events on your account.</CardDescription>
        </div>
      </div>
    </CardHeader>

    <CardContent class="px-0">
      <Table>
        <TableHeader class="bg-muted/50">
          <TableRow>
            <TableHead class="px-6">Event</TableHead>
            <TableHead class="px-6">Device</TableHead>
            <TableHead class="px-6">IP address</TableHead>
            <TableHead class="px-6 text-right">When</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="loading">
            <TableRow v-for="i in 3" :key="i">
              <TableCell v-for="j in 4" :key="j" class="px-6 py-3"><SkeletonLoader width="100px" height="16px" /></TableCell>
            </TableRow>
          </template>
          <TableEmpty v-else-if="!events.length" :colspan="4" class="text-muted-foreground">Nothing yet.</TableEmpty>
          <TableRow v-for="event in events" v-else :key="event.id">
            <TableCell class="px-6 py-3">
              <div class="flex flex-wrap items-center gap-2">
                <StatusBadge :tone="describe(event).tone">{{ describe(event).label }}</StatusBadge>
                <span v-if="detail(event)" class="text-xs text-muted-foreground">{{ detail(event) }}</span>
              </div>
            </TableCell>
            <TableCell class="px-6 py-3 text-sm text-muted-foreground">{{ event.device }}</TableCell>
            <TableCell class="px-6 py-3 font-mono text-xs text-muted-foreground">{{ event.ip_address || '—' }}</TableCell>
            <TableCell class="px-6 py-3 text-right text-sm text-muted-foreground">{{ formatDateTime(event.created_at) }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </CardContent>
  </Card>
</template>
