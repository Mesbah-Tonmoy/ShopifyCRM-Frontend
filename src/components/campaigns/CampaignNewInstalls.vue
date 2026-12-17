<template>
  <div class="flex flex-col gap-6">
    <AppAlert v-if="data.draft" tone="info" title="You have an email for new installs that has not been sent">
      {{ data.draft.edited ? 'Edited' : 'Opened' }} {{ formatRelative(data.draft.updated_at) }}.
      <template v-if="canManage" #action>
        <div class="flex gap-2">
          <Button variant="outline" size="sm" :disabled="busy" @click="emit('discardDraft')">Discard</Button>
          <Button size="sm" :disabled="busy" @click="emit('editDraft')">Continue</Button>
        </div>
      </template>
    </AppAlert>

    <Card v-if="!data.settings && data.sends.length < 2" class="items-center gap-0 px-6 py-14 text-center">
      <span class="mb-4 flex size-10 items-center justify-center rounded-lg bg-muted"><Store class="size-5" /></span>
      <h2 class="font-heading text-base font-semibold">
        {{ data.joined ? `${plural(data.joined, 'store')} installed since this went out` : 'No new stores since this went out' }}
      </h2>
      <p class="mt-1 max-w-md text-sm text-muted-foreground">
        {{
          data.joined
            ? `${data.joined === 1 ? 'It matches' : 'They match'} its audience and ${data.joined === 1 ? 'has' : 'have'} not received it. Send it once, or to every new store from now on.`
            : 'You can still turn it on for the stores that install from now on.'
        }}
      </p>
      <Button v-if="canSend" class="mt-5" @click="emit('open')">
        <Store />
        Send to new installs
      </Button>
    </Card>

    <template v-else>
      <Card class="gap-0 px-6 py-5">
        <div class="flex flex-wrap items-center gap-3">
          <h2 class="font-heading text-base font-semibold">Automatic sending</h2>
          <StatusBadge :tone="data.active ? 'success' : data.settings ? 'info' : 'neutral'">
            {{ data.active ? 'On' : data.settings ? 'Starts after the first send' : 'Off' }}
          </StatusBadge>
          <span class="flex-1" />
          <template v-if="canSend">
            <Button v-if="data.settings" variant="outline" size="sm" :disabled="busy" @click="emit('turnOff')">Turn off</Button>
            <Button variant="outline" size="sm" :disabled="busy" @click="emit('open')">
              <component :is="data.settings ? Pencil : Store" />
              {{ data.settings ? 'Change' : 'Send to new installs' }}
            </Button>
          </template>
        </div>
        <p class="mt-2 text-sm text-muted-foreground">
          <template v-if="data.settings">
            Each new store gets it {{ afterInstalling(data.settings) }}{{ untilText(data.settings) || ', until you turn it off' }}.
            They get the {{ activeVersion?.edited ? `version edited ${formatDate(activeVersion.at)}` : 'email as first sent' }}.
          </template>
          <template v-else>
            New stores do not get this campaign.
            <template v-if="data.joined">{{ plural(data.joined, 'store') }} installed since and {{ data.joined === 1 ? 'has' : 'have' }} not received it.</template>
          </template>
        </p>
      </Card>

      <Card class="gap-0 overflow-hidden py-0">
        <h2 class="border-b px-6 py-4 font-heading text-base font-semibold">Sends of this campaign</h2>
        <Table>
          <TableHeader class="bg-muted/50">
            <TableRow>
              <TableHead :class="CELL">Send</TableHead>
              <TableHead :class="CELL">Stores</TableHead>
              <TableHead :class="CELL">Email</TableHead>
              <TableHead :class="CELL">Status</TableHead>
              <TableHead :class="CELL"><span class="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="send in data.sends" :key="send.id">
              <TableCell :class="CELL">
                <span class="block font-medium">{{ sendName(send) }}</span>
                <span class="block text-xs text-muted-foreground">{{ sendDate(send) }}</span>
              </TableCell>
              <TableCell :class="[CELL, 'tabular-nums']">
                {{ formatCount(send.sent_count) }}
                <span v-if="send.failed_count" class="block text-xs text-destructive">{{ formatCount(send.failed_count) }} failed</span>
              </TableCell>
              <TableCell :class="CELL">
                <Button variant="ghost" size="sm" class="-ml-3 font-normal" title="View email" @click="emit('viewEmail', send.version_id)">
                  {{ versionLabel(versionOf(send.version_id)) }}
                  <Eye />
                </Button>
              </TableCell>
              <TableCell :class="CELL">
                <StatusBadge :tone="SEND_STATUS[send.status].tone" :dot="['preparing', 'sending'].includes(send.status)">{{ SEND_STATUS[send.status].label }}</StatusBadge>
                <span v-if="send.error" class="mt-1 block max-w-60 text-xs whitespace-normal text-destructive">{{ send.error }}</span>
              </TableCell>
              <TableCell :class="[CELL, 'text-right']">
                <div v-if="canSend && send.kind !== 'first'" class="flex justify-end gap-1">
                  <Button
                    v-for="action in actionsOf(send)"
                    :key="action.key"
                    variant="ghost"
                    size="icon-sm"
                    :title="action.label"
                    :aria-label="action.label"
                    :class="action.key === 'cancel' && 'text-destructive'"
                    :disabled="busy"
                    @click="emit('control', send, action.key)"
                  >
                    <component :is="action.icon" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>

      <Card v-if="data.active || data.latest.length" class="gap-0 overflow-hidden py-0">
        <div class="flex flex-wrap items-baseline justify-between gap-2 border-b px-6 py-4">
          <h2 class="font-heading text-base font-semibold">Latest new installs</h2>
          <span v-if="data.waiting_count" class="text-sm text-muted-foreground">
            {{ formatCount(data.waiting_count) }} waiting{{ data.waiting_count > data.waiting.length ? `, the next ${data.waiting.length} shown` : '' }}
          </span>
        </div>
        <p v-if="!data.waiting.length && !data.latest.length" class="px-6 py-10 text-center text-sm text-muted-foreground">
          The first stores appear here as they install.
        </p>
        <Table v-else>
          <TableHeader class="bg-muted/50">
            <TableRow>
              <TableHead :class="CELL">Store</TableHead>
              <TableHead :class="CELL">Installed</TableHead>
              <TableHead :class="CELL">Status</TableHead>
              <TableHead :class="CELL">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="row in rows" :key="row.key">
              <TableCell :class="CELL">
                <span class="block font-medium">{{ row.store_name || 'Unnamed store' }}</span>
                <span class="block text-xs text-muted-foreground">{{ row.email }}</span>
              </TableCell>
              <TableCell :class="[CELL, 'text-muted-foreground']">{{ formatDateTime(row.installed_at, '—') }}</TableCell>
              <TableCell :class="CELL"><StatusBadge :tone="row.status.tone">{{ row.status.label }}</StatusBadge></TableCell>
              <TableCell :class="[CELL, 'text-muted-foreground']">{{ row.details }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Card>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import { Ban, Eye, Pause, Pencil, Play, RotateCcw, Store } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppAlert from '@/components/common/AppAlert.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import type { CampaignNewInstalls, CampaignSend } from '@/services/campaignService';
import { formatDate, formatDateTime, formatRelative } from '@/utils/date';
import { RECIPIENT_STATUS, formatCount, plural } from './campaignMeta';
import { SEND_STATUS, afterInstalling, untilText, versionLabel } from './newInstalls';

type SendAction = 'pause' | 'resume' | 'cancel' | 'retry-failed';

/** The New installs tab: whether it is on, every send, and the stores it reached last. */
const props = defineProps<{ data: CampaignNewInstalls; canSend: boolean; canManage: boolean; busy: boolean }>();
const emit = defineEmits<{
  open: [];
  turnOff: [];
  editDraft: [];
  discardDraft: [];
  viewEmail: [versionId: number];
  control: [send: CampaignSend, action: SendAction];
}>();

const CELL = 'px-6 py-4';

const versionOf = (id: number) => props.data.versions.find((version) => version.id === id);
const activeVersion = computed(() => (props.data.active ? versionOf(props.data.active.version_id) : undefined));

const sendName = (send: CampaignSend) =>
  ({
    first: 'First send',
    once: `Stores that joined since ${formatDate(send.installed_after)}`,
    automatic: 'New installs, one by one',
  })[send.kind];

const sendDate = (send: CampaignSend) => {
  if (send.kind !== 'automatic') return formatDateTime(send.started_at);
  return send.finished_at ? `${formatDate(send.started_at)} to ${formatDate(send.finished_at)}` : `Since ${formatDate(send.started_at)}`;
};

const actionsOf = (send: CampaignSend) => {
  const list: { key: SendAction; label: string; icon: Component }[] = [];
  if (send.retryable_count) list.push({ key: 'retry-failed', label: 'Retry failed', icon: RotateCcw });
  if (send.status === 'sending') list.push({ key: 'pause', label: 'Pause', icon: Pause });
  if (send.status === 'paused') list.push({ key: 'resume', label: 'Resume', icon: Play });
  if (['preparing', 'sending', 'paused'].includes(send.status)) list.push({ key: 'cancel', label: 'Cancel', icon: Ban });
  return list;
};

const rows = computed(() => [
  ...props.data.waiting.map((store) => ({
    key: `waiting-${store.installation_id}`,
    ...store,
    status: { label: 'Waiting', tone: 'neutral' as const },
    details: `Goes out ${formatDateTime(store.due_at)}`,
  })),
  ...props.data.latest.map((recipient) => ({
    ...recipient,
    key: `sent-${recipient.id}`,
    status: RECIPIENT_STATUS[recipient.status],
    details: recipient.error ?? formatDateTime(recipient.sent_at),
  })),
]);
</script>
