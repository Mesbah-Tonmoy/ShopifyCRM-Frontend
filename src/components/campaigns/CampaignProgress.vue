<template>
  <span v-if="campaign.status === 'draft'" class="text-muted-foreground">—</span>
  <span v-else-if="campaign.status === 'scheduled'" class="text-xs whitespace-nowrap text-muted-foreground">
    {{ campaign.scheduled_at ? `Goes out ${formatDateTime(campaign.scheduled_at)}` : 'Scheduled' }}
  </span>
  <span v-else-if="campaign.status === 'preparing'" class="text-xs text-muted-foreground">Building the list…</span>
  <span v-else class="flex items-center gap-2.5">
    <span
      :class="cn('h-1.5 shrink-0 overflow-hidden rounded-full bg-muted', wide ? 'w-full' : 'w-20')"
      role="progressbar"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="`${percent}% done`"
    >
      <span class="block h-full rounded-full bg-primary transition-[width] duration-500" :style="{ width: `${percent}%` }" />
    </span>
    <span v-if="!wide" class="text-xs whitespace-nowrap text-muted-foreground">
      {{ formatCount(campaign.sent_count) }} of {{ formatCount(campaign.total_recipients) }} sent
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import type { Campaign } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import { formatCount, progressPercent } from './campaignMeta';

/** How far a send has got. In the list: a short bar plus "x of y sent"; `wide`: a full-width bar alone. */
const props = withDefaults(defineProps<{ campaign: Campaign; wide?: boolean }>(), { wide: false });

const percent = computed(() => progressPercent(props.campaign));
</script>
