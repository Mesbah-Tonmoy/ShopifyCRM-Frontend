<template>
  <span v-if="campaign.status === 'draft'" class="text-muted-foreground">—</span>
  <span v-else-if="campaign.status === 'scheduled'" class="text-xs whitespace-nowrap text-muted-foreground">
    {{ campaign.scheduled_at ? `Goes out ${goesOutText(campaign)}` : 'Scheduled' }}
  </span>
  <span v-else-if="campaign.status === 'preparing'" class="text-xs text-muted-foreground">Building the list…</span>
  <span v-else class="flex items-center gap-2.5">
    <ProgressBar :percent="percent" :class="wide ? 'w-full' : 'w-20'" />
    <span v-if="!wide" class="text-xs whitespace-nowrap text-muted-foreground">
      {{ formatCount(campaign.sent_count) }} of {{ formatCount(campaign.total_recipients) }} sent
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import ProgressBar from '@/components/common/ProgressBar.vue';
import type { Campaign } from '@/services/campaignService';
import { formatCount, progressPercent } from './campaignMeta';
import { goesOutText } from './sendTiming';

/** How far a send has got. In the list: a short bar plus "x of y sent"; `wide`: a full-width bar alone. */
const props = withDefaults(defineProps<{ campaign: Campaign; wide?: boolean }>(), { wide: false });

const percent = computed(() => progressPercent(props.campaign));
</script>
