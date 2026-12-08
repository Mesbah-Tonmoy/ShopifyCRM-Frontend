<template>
  <StatusBadge :tone="meta.tone" :dot="!!meta.live">{{ meta.label }}</StatusBadge>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import type { CampaignStatus } from '@/services/campaignService';
import { CAMPAIGN_STATUS } from './campaignMeta';

const props = defineProps<{ status: CampaignStatus }>();

const meta = computed(() => CAMPAIGN_STATUS[props.status] ?? CAMPAIGN_STATUS.draft);
</script>
