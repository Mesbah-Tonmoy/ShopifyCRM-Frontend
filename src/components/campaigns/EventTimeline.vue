<template>
  <ChartContainer :config="config" class="aspect-auto h-40 w-full" role="img" :aria-label="summary">
    <VisXYContainer :data="rows" :x-domain="[-0.5, counts.length - 0.5]" :y-domain="[0, top]">
      <VisGroupedBar :x="(row: Row) => row.index" :y="(row: Row) => row.count" color="var(--color-count)" :rounded-corners="4" :bar-padding="0.15" :bar-min-height="0" />
      <VisAxis
        type="x"
        :tick-line="false"
        :domain-line="false"
        :grid-line="false"
        :tick-values="[-0.5, 3.5, 7.5, 11.5, 15.5]"
        :tick-text-align="(_value: number | Date, index: number) => (index === 0 ? 'left' : index === 4 ? 'right' : 'center')"
        :tick-format="(index: number) => (index < 0 ? 'Sent' : `${(index + 0.5) * stepHours} h`)"
      />
      <VisAxis type="y" :tick-values="[0, top / 2, top]" :tick-line="false" :domain-line="false" :tick-format="(value: number) => formatCount(value)" />
      <ChartTooltip />
      <ChartCrosshair color="transparent" :template="componentToString(config, ChartTooltipContent, { labelFormatter: stepLabel })" />
    </VisXYContainer>
  </ChartContainer>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { VisAxis, VisGroupedBar, VisXYContainer } from '@unovis/vue';
import { ChartContainer, ChartCrosshair, ChartTooltip, ChartTooltipContent, componentToString, type ChartConfig } from '@/components/ui/chart';
import { formatCount } from './campaignMeta';

/** Clicks or opens in the first two days, one bar per few hours. */
const props = defineProps<{ counts: number[]; stepHours: number; label: string }>();

interface Row {
  index: number;
  count: number;
}

const rows = computed<Row[]>(() => props.counts.map((count, index) => ({ index, count })));
/** The top of the scale: a round, even number, so half of it is whole too. */
const top = computed(() => {
  const most = Math.max(0, ...props.counts);
  const step = [2, 4, 10, 20, 40, 100, 200, 400, 1000, 2000, 4000, 10000].find((size) => size * 5 >= most) ?? 20000;
  return Math.max(2, Math.ceil(most / step) * step);
});

const config = computed<ChartConfig>(() => ({ count: { label: props.label, color: 'var(--primary)' } }));

const stepLabel = (index: number | Date) => {
  const from = Math.round(Number(index)) * props.stepHours;
  return `${from} to ${from + props.stepHours} h after sending`;
};

const summary = computed(() => {
  const total = props.counts.reduce((sum, count) => sum + count, 0);
  const peak = props.counts.indexOf(Math.max(...props.counts));
  return total ? `${formatCount(total)} ${props.label.toLowerCase()} in the first 48 hours, most of them ${stepLabel(peak)}.` : `No ${props.label.toLowerCase()} in the first 48 hours.`;
});
</script>
