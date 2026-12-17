<template>
  <div class="flex flex-wrap items-start gap-6">
    <Card class="min-w-0 flex-[1.2_1_28rem] gap-0 overflow-hidden py-0">
      <div class="border-b px-6 py-4">
        <h2 class="font-heading text-base font-semibold">Click map</h2>
        <p class="text-sm text-muted-foreground">
          Share of the {{ plural(report.clicked, 'store') }} that clicked, and how many. A store can click more than one link.
        </p>
      </div>
      <div v-if="loading" class="flex h-[720px] items-center justify-center"><Spinner class="size-6" /></div>
      <ScaledEmailFrame v-else-if="html" :html="html" mode="desktop" :height="720" />
      <div v-else class="flex flex-col items-center gap-4 px-6 py-16 text-center text-sm text-muted-foreground">
        The email could not be loaded.
        <Button variant="outline" size="sm" @click="load">Try again</Button>
      </div>
    </Card>

    <Card class="min-w-0 flex-[1_1_22rem] gap-0 overflow-hidden py-0">
      <h2 class="border-b px-6 py-4 font-heading text-base font-semibold">Links</h2>
      <p v-if="!report.links.length" class="px-6 py-10 text-center text-sm text-muted-foreground">This email has no links to track.</p>
      <ul v-else class="flex flex-col text-sm">
        <li v-for="link in report.links" :key="link.id" class="flex items-center gap-4 border-b px-6 py-4 last:border-b-0">
          <div class="min-w-0 flex-1">
            <span class="block font-medium">{{ link.label }}</span>
            <span class="block truncate text-xs text-muted-foreground" :title="link.url">{{ link.url }}</span>
            <span class="mt-2 block h-1.5">
              <span class="block h-full rounded-r-full bg-primary/70" :style="{ width: `${most ? (link.stores / most) * 100 : 0}%` }" />
            </span>
          </div>
          <div class="text-right">
            <span class="block font-semibold tabular-nums">{{ formatCount(link.stores) }}</span>
            <span class="block text-xs whitespace-nowrap text-muted-foreground">{{ plural(link.clicks, 'click') }}</span>
          </div>
        </li>
      </ul>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { campaignService, type CampaignReport } from '@/services/campaignService';
import ScaledEmailFrame from './ScaledEmailFrame.vue';
import { formatCount, plural } from './campaignMeta';

/** The email as it was sent, with each link's share of clicks drawn on it. */
const props = defineProps<{ campaignId: number; report: CampaignReport }>();

const html = ref<string | null>(null);
const loading = ref(true);
const most = computed(() => Math.max(0, ...props.report.links.map((link) => link.stores)));

const load = async () => {
  loading.value = html.value === null;
  try {
    const { data } = await campaignService.clickMap(props.campaignId);
    html.value = data.html;
  } catch {
    // Keep what is shown; the list beside it has the same numbers.
  } finally {
    loading.value = false;
  }
};

// Drawn by the server, so it is fetched again only when a number changed.
watch(() => JSON.stringify([props.report.clicked, props.report.links.map((link) => link.stores)]), load, { immediate: true });
</script>
