<template>
  <Card class="gap-0 overflow-hidden py-0">
    <div class="flex flex-col gap-3 border-b px-6 py-5">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="font-heading text-base font-semibold">{{ title }}</h2>
        <span class="text-sm text-muted-foreground">{{ goesOutText(campaign) }}</span>
      </div>
    </div>
    <div v-if="!zones" class="flex justify-center py-16">
      <div v-if="failed" class="flex flex-col items-center gap-4 text-sm text-muted-foreground">
        The time zones could not be loaded.
        <Button variant="outline" size="sm" @click="refresh">Try again</Button>
      </div>
      <Spinner v-else class="size-6" />
    </div>
    <p v-else-if="!zones.length" class="px-6 py-16 text-center text-sm text-muted-foreground">No store in the audience is due in any time zone.</p>
    <TimezoneTable v-else :zones="zones" />
  </Card>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { campaignService, type Campaign, type CampaignTimezone } from '@/services/campaignService';
import TimezoneTable from './TimezoneTable.vue';
import { plural } from './campaignMeta';
import { goesOutText } from './sendTiming';

/** Where a campaign sent by time zone has got to, zone by zone. */
const props = defineProps<{ campaign: Campaign }>();

const zones = ref<CampaignTimezone[] | null>(null);
const failed = ref(false);

const refresh = async () => {
  try {
    const { data } = await campaignService.timezones(props.campaign.id);
    zones.value = data.zones;
    failed.value = false;
  } catch {
    // A failed refresh keeps what is on screen.
    failed.value = !zones.value;
  }
};

const title = computed(() => {
  if (!zones.value) return 'Time zones';
  if (props.campaign.status === 'scheduled') return `${plural(zones.value.length, 'time zone')} waiting`;
  return `${zones.value.filter((zone) => zone.status === 'done').length} of ${plural(zones.value.length, 'time zone')} done`;
});

onMounted(refresh);
watch(() => [props.campaign.status, props.campaign.sent_count], refresh);
// A zone also moves from waiting to sending on its own, as time passes.
const timer = window.setInterval(() => {
  if (props.campaign.status === 'sending' && !document.hidden) refresh();
}, 60_000);
onBeforeUnmount(() => window.clearInterval(timer));
</script>
