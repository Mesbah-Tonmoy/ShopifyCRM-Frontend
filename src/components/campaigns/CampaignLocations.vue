<template>
  <div class="flex flex-wrap items-stretch gap-6">
    <Card class="min-w-0 flex-[2_1_30rem] gap-4 p-6">
      <div>
        <h2 class="font-heading text-base font-medium">Where the clicks came from</h2>
        <p class="text-sm text-muted-foreground">By the store's country, not the reader's IP address.</p>
      </div>
      <WorldMap
        :countries="report.countries"
        legend-title="Stores that clicked"
        label="World map shaded by the number of stores that clicked. The country list has the same numbers."
        :describe="(count) => (count ? `${plural(count, 'store')} clicked` : 'No clicks')"
      />
    </Card>

    <Card class="min-w-0 flex-[1_1_20rem] gap-0 overflow-hidden py-0">
      <h2 class="border-b px-6 py-4 font-heading text-base font-semibold">Countries</h2>
      <div v-if="report.country_unknown" class="border-b bg-muted/40 px-6 py-4 text-sm">
        <div class="flex items-baseline justify-between gap-3">
          <span class="font-medium">Unknown</span>
          <span class="font-semibold tabular-nums">{{ formatCount(report.country_unknown) }}</span>
        </div>
        <p class="mt-1 text-muted-foreground">These stores clicked, but their app had not sent us their country when this went out.</p>
      </div>
      <div class="custom-scrollbar max-h-[420px] overflow-auto">
        <CountryList :countries="report.countries" />
        <p v-if="!report.clicked" class="px-6 py-10 text-center text-sm text-muted-foreground">No clicks yet.</p>
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { Card } from '@/components/ui/card';
import CountryList from '@/components/maps/CountryList.vue';
import WorldMap from '@/components/maps/WorldMap.vue';
import type { CampaignReport } from '@/services/campaignService';
import { formatCount, plural } from './campaignMeta';

/** The countries of the stores that clicked. */
defineProps<{ report: CampaignReport }>();
</script>
