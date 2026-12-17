<template>
  <Table>
    <TableHeader :class="compact ? '' : 'bg-muted/50'">
      <TableRow>
        <TableHead :class="cell">Time zone<span class="sm:hidden">, your time</span></TableHead>
        <TableHead :class="[cell, 'hidden sm:table-cell']">Your time</TableHead>
        <TableHead :class="cn(cell, compact && 'text-right')">Stores</TableHead>
        <TableHead v-if="!compact" :class="cell">Status</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="zone in zones" :key="zone.timezone">
        <TableCell :class="[cell, rowHeight]">
          <span class="block font-medium">{{ zoneCity(zone.timezone) }}</span>
          <!-- On a phone the time sits here, so the other columns fit. -->
          <span class="block text-xs text-muted-foreground sm:hidden">{{ formatDateTime(zone.at) }}</span>
          <span v-if="zone.unknown" class="block text-xs whitespace-normal text-muted-foreground">{{ unknownText(zone) }}</span>
        </TableCell>
        <TableCell :class="[cell, rowHeight, 'hidden whitespace-nowrap text-muted-foreground sm:table-cell']">{{ formatDateTime(zone.at) }}</TableCell>
        <TableCell :class="[cell, rowHeight, 'tabular-nums', compact && 'text-right']">{{ formatCount(zone.stores) }}</TableCell>
        <TableCell v-if="!compact" :class="[cell, rowHeight]">
          <StatusBadge v-if="zone.status" :tone="STATUS[zone.status].tone">{{ STATUS[zone.status].label }}</StatusBadge>
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import type { Tone } from '@/lib/tones';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import StatusBadge from '@/components/common/StatusBadge.vue';
import type { CampaignTimezone, TimezoneStatus } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import { zoneCity } from '@/utils/timezone';
import { formatCount } from './campaignMeta';

/** When each time zone gets a campaign and how many stores it has; `compact` before sending, without a status. */
const props = withDefaults(defineProps<{ zones: CampaignTimezone[]; compact?: boolean }>(), { compact: false });

const STATUS: Record<TimezoneStatus, { label: string; tone: Tone }> = {
  waiting: { label: 'Waiting', tone: 'neutral' },
  next: { label: 'Next', tone: 'neutral' },
  sending: { label: 'Sending', tone: 'info' },
  paused: { label: 'Paused', tone: 'warning' },
  done: { label: 'Sent', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const cell = computed(() => (props.compact ? 'px-3 sm:px-4' : 'px-3 sm:px-6'));
const rowHeight = computed(() => (props.compact ? 'py-2.5' : 'py-4'));

const unknownText = ({ stores, unknown }: CampaignTimezone) =>
  stores === unknown ? 'No known time zone' : `${formatCount(unknown)} of them with no known time zone`;
</script>
