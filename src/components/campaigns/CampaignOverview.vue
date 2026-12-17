<template>
  <div class="flex flex-col gap-6">
    <Card v-if="!report.tracks_clicks && !report.tracks_opens" class="p-0">
      <Empty class="py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon"><ChartNoAxesColumn /></EmptyMedia>
          <EmptyTitle>Tracking was off for this campaign</EmptyTitle>
          <EmptyDescription>Clicks and opens were not recorded. You can turn tracking on in the Review &amp; send step of the next one.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </Card>

    <Card v-else-if="quiet" class="p-0">
      <Empty class="py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon"><ChartNoAxesColumn /></EmptyMedia>
          <EmptyTitle>No clicks or opens yet</EmptyTitle>
          <EmptyDescription>The first ones usually arrive within an hour. This page updates by itself.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </Card>

    <Card v-else class="gap-0 p-6">
      <div class="mb-5 flex flex-wrap items-start gap-4">
        <div class="min-w-0 flex-[1_1_16rem]">
          <h2 class="font-heading text-base font-medium">First 48 hours</h2>
          <p class="text-sm text-muted-foreground">In steps of three hours, from when each store was sent its copy.</p>
        </div>
        <div v-if="report.tracks_opens" class="flex items-start gap-3">
          <Switch id="leave-out-automatic" v-model="humanOnly" class="mt-0.5" />
          <div class="max-w-xs">
            <Label for="leave-out-automatic">Leave out automatic opens</Label>
            <p class="mt-1 text-sm text-muted-foreground">{{ automaticText }}</p>
          </div>
        </div>
      </div>
      <div :class="cn('grid gap-8', report.tracks_clicks && report.tracks_opens && 'lg:grid-cols-2')">
        <div v-if="report.tracks_clicks" class="min-w-0">
          <h3 class="mb-3 text-sm font-medium">Clicks</h3>
          <EventTimeline :counts="report.timeline.clicks" :step-hours="report.timeline.step_hours" label="Clicks" />
        </div>
        <div v-if="report.tracks_opens" class="min-w-0">
          <h3 class="mb-3 text-sm font-medium">Opens <span class="font-normal text-muted-foreground">estimate</span></h3>
          <EventTimeline :counts="humanOnly ? report.timeline.opens : report.timeline.opens_all" :step-hours="report.timeline.step_hours" label="Opens" />
        </div>
      </div>
    </Card>

    <LinkTable v-if="report.tracks_clicks" :report="report" @show="(link) => emit('show-link', link)">
      <template #actions>
        <Button variant="outline" size="sm" @click="emit('open-tab', 'clicks')">Click map</Button>
        <Button variant="outline" size="sm" @click="emit('show-link', 'all')">All activity</Button>
      </template>
    </LinkTable>

    <Card class="gap-0 overflow-hidden py-0">
      <h2 class="border-b px-6 py-4 font-heading text-base font-semibold">Delivery</h2>
      <dl class="grid gap-x-12 px-6 py-2 text-sm sm:grid-cols-2">
        <div v-for="row in delivery" :key="row.label" class="flex justify-between gap-4 py-3">
          <dt class="text-muted-foreground">{{ row.label }}</dt>
          <dd :class="cn('text-right font-medium tabular-nums', row.bad && 'text-destructive')">{{ row.value }}</dd>
        </div>
      </dl>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ChartNoAxesColumn } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { Campaign, CampaignReport } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import EventTimeline from './EventTimeline.vue';
import LinkTable from './LinkTable.vue';
import { formatCount, plural, providerName } from './campaignMeta';

/** The first tab of a sent campaign: how it did, and how the sending went. */
const props = defineProps<{ campaign: Campaign; report: CampaignReport }>();
/** Shared with the Opened figure at the top of the page. */
const humanOnly = defineModel<boolean>('humanOnly', { required: true });
const emit = defineEmits<{ 'show-link': [link: string]; 'open-tab': [tab: 'clicks'] }>();

const quiet = computed(() => {
  const { clicked, opened_all, automatic_clicks, unsubscribe_page } = props.report;
  return !clicked && !opened_all && !automatic_clicks && !unsubscribe_page.stores;
});

const automaticText = computed(() => {
  const only = props.report.opened_all - props.report.opened;
  return only
    ? `For ${plural(only, 'store')} the only opens came from Apple Mail, an image proxy or a mail scanner, not from a reader.`
    : 'Apple Mail and mail scanners load images without anyone reading. None so far.';
});

const delivery = computed(() => {
  const c = props.campaign;
  return [
    { label: 'Failed', value: formatCount(c.failed_count), bad: c.failed_count > 0 },
    { label: 'Bounced', value: formatCount(c.bounced_count), bad: c.bounced_count > 0 },
    { label: 'Skipped', value: formatCount(c.skipped_count), bad: false },
    { label: 'Marked as spam', value: formatCount(c.complained_count), bad: c.complained_count > 0 },
    { label: 'Sent through', value: providerName(c.mail_provider), bad: false },
    { label: c.finished_at ? 'Finished' : 'Started', value: formatDateTime(c.finished_at ?? c.started_at, '—'), bad: false },
    { label: 'Sent by', value: c.sent_by?.name ?? '—', bad: false },
    { label: 'Written by', value: c.created_by?.name ?? '—', bad: false },
  ];
});
</script>
