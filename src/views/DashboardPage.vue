<script setup lang="ts">
import { onMounted, computed, type Component } from 'vue';
import { useDashboardStore } from '@/stores/dashboard';
import { VisArea, VisAxis, VisLine, VisXYContainer } from '@unovis/vue';
import { Blocks, CircleCheck, Clock, Layers, Plus, Users } from '@lucide/vue';
import SkeletonLoader from '@/components/common/SkeletonLoader.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import AppAlert from '@/components/common/AppAlert.vue';
import MyPortalsCard from '@/components/portals/MyPortalsCard.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import {
  ChartContainer,
  ChartCrosshair,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
  type ChartConfig,
} from '@/components/ui/chart';
import { toneDotClasses } from '@/lib/tones';

const dashboardStore = useDashboardStore();

onMounted(() => {
  dashboardStore.fetchDashboardStats();
});

type StatKey = keyof NonNullable<typeof dashboardStore.stats>;

const statTiles: { label: string; to: string; key: StatKey; icon: Component }[] = [
  { label: 'Total Apps', to: '/apps', key: 'total_apps', icon: Blocks },
  { label: 'Installations', to: '/installations', key: 'total_installations', icon: Layers },
  { label: 'Active Stores', to: '/installations', key: 'active_stores', icon: CircleCheck },
  { label: 'Total Users', to: '/accounts/users', key: 'total_users', icon: Users },
];

// One series per app. Keys are CSS-safe ("app0", "app1", …) because the chart turns each into a
// `--color-<key>` variable; the colours are theme tokens, so the chart follows dark mode by itself.
// --chart-1 is the lightest shade and faint on a white card, so the mid tones come first.
const SERIES_COLORS = ['var(--chart-2)', 'var(--chart-4)', 'var(--chart-3)', 'var(--chart-5)', 'var(--chart-1)'];

type ChartRow = { index: number; label: string } & { [key: `app${number}`]: number };

const seriesKeys = computed(() => dashboardStore.chartData.map((_, i) => `app${i}` as const));

const chartConfig = computed<ChartConfig>(() =>
  Object.fromEntries(
    dashboardStore.chartData.map((dataset, i) => [
      `app${i}`,
      { label: dataset.app_name, color: SERIES_COLORS[i % SERIES_COLORS.length] },
    ])
  )
);

// Every app carries the same 30 days ("Nov 01" …), so a day's index is its x position.
const chartRows = computed<ChartRow[]>(() => {
  const days = dashboardStore.chartData[0]?.data ?? [];
  return days.map((day, index) => {
    const row: ChartRow = { index, label: day.date };
    dashboardStore.chartData.forEach((dataset, i) => {
      row[`app${i}`] = dataset.data[index]?.count ?? 0;
    });
    return row;
  });
});

const x = (row: ChartRow) => row.index;
const value = (row: ChartRow, i: number) => row[`app${i}`] ?? 0;

// Areas stack; each outline sits on the running total of the series below it.
const areaY = computed(() => seriesKeys.value.map((_, i) => (row: ChartRow) => value(row, i)));
const lineY = computed(() =>
  seriesKeys.value.map((_, i) => (row: ChartRow) => {
    let total = 0;
    for (let j = 0; j <= i; j++) total += value(row, j);
    return total;
  })
);

const seriesColor = (i: number) => `var(--color-app${i})`;

// Vertical fade for each area, as in the shadcn area-chart examples.
const svgDefs = computed(() =>
  seriesKeys.value
    .map(
      (key) => `
        <linearGradient id="fill-${key}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stop-color="var(--color-${key})" stop-opacity="0.6" />
          <stop offset="95%" stop-color="var(--color-${key})" stop-opacity="0.05" />
        </linearGradient>`
    )
    .join('')
);

const dayLabel = (index: number | Date) => chartRows.value[Number(index)]?.label ?? '';
const wholeNumber = (tick: number | Date) => (Number.isInteger(Number(tick)) ? String(tick) : '');
</script>

<template>
  <div>
    <PageHeader
      title="Dashboard"
      description="Welcome to your Shopify CRM dashboard"
    />

    <!-- Error State -->
    <AppAlert v-if="dashboardStore.error" tone="danger" class="mb-6">
      {{ dashboardStore.error }}
    </AppAlert>

    <!-- The organisation's other portals; renders nothing without portal access -->
    <MyPortalsCard class="mb-6" />

    <!-- Stats Grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <RouterLink
        v-for="tile in statTiles"
        :key="tile.label"
        :to="tile.to"
        class="group block rounded-2xl"
      >
        <Card class="h-full transition-colors group-hover:bg-muted/50">
          <CardContent class="flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{{ tile.label }}</p>
              <div v-if="dashboardStore.loading" class="mt-2">
                <SkeletonLoader width="60px" height="32px" />
              </div>
              <p v-else class="font-heading text-3xl font-semibold text-foreground mt-2">{{ dashboardStore.stats?.[tile.key] || 0 }}</p>
            </div>
            <div class="flex size-12 items-center justify-center rounded-xl bg-muted text-foreground">
              <component :is="tile.icon" class="size-6" />
            </div>
          </CardContent>
        </Card>
      </RouterLink>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
      <!-- Installation Chart -->
      <Card class="lg:col-span-2">
        <CardHeader>
          <CardTitle>Installation Trends</CardTitle>
          <CardAction>
            <Badge variant="secondary">Last 30 Days</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div v-if="dashboardStore.loading" class="h-[300px] w-full">
            <SkeletonLoader width="100%" height="100%" />
          </div>
          <ChartContainer v-else-if="chartRows.length" :config="chartConfig" class="aspect-auto h-[300px] w-full" cursor>
            <VisXYContainer :data="chartRows" :svg-defs="svgDefs" :margin="{ left: -24 }">
              <VisArea :x="x" :y="areaY" :color="(_: ChartRow, i: number) => `url(#fill-app${i})`" :opacity="0.8" />
              <VisLine :x="x" :y="lineY" :color="(_: ChartRow, i: number) => seriesColor(i)" :line-width="1.5" />
              <VisAxis
                type="x"
                :x="x"
                :tick-line="false"
                :domain-line="false"
                :grid-line="false"
                :num-ticks="6"
                :tick-format="dayLabel"
              />
              <VisAxis type="y" :num-ticks="4" :tick-line="false" :domain-line="false" :tick-format="wholeNumber" />
              <ChartTooltip />
              <ChartCrosshair
                :template="componentToString(chartConfig, ChartTooltipContent, { labelFormatter: dayLabel })"
                :color="(_: ChartRow, i: number) => seriesColor(i)"
              />
            </VisXYContainer>
            <ChartLegendContent />
          </ChartContainer>
          <Empty v-else class="h-[300px]">
            <EmptyHeader>
              <EmptyTitle>No apps connected yet</EmptyTitle>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>

      <!-- Recent Activity -->
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent class="flex-1">
          <div v-if="dashboardStore.loading" class="space-y-4">
            <div v-for="i in 5" :key="i" class="flex gap-4">
              <SkeletonLoader width="40px" height="40px" custom-class="rounded-lg" />
              <div class="flex-1 space-y-2">
                <SkeletonLoader width="150px" height="14px" />
                <SkeletonLoader width="100px" height="10px" />
              </div>
            </div>
          </div>
          <Empty v-else-if="dashboardStore.recentActivity.length === 0" class="py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Clock />
              </EmptyMedia>
              <EmptyTitle class="text-sm font-normal text-muted-foreground">No recent activity</EmptyTitle>
            </EmptyHeader>
          </Empty>
          <div v-else class="space-y-6">
            <div v-for="activity in dashboardStore.recentActivity" :key="activity.id" class="flex gap-4">
              <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                <Plus class="size-5" />
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-semibold text-foreground truncate">New install: {{ activity.store_name }}</p>
                <p class="text-xs text-muted-foreground truncate">{{ activity.app_name }} · {{ activity.created_at }}</p>
              </div>
              <div v-if="activity.is_active" :class="['size-2 rounded-full mt-1.5 shrink-0', toneDotClasses.success]"></div>
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button as-child variant="link" class="w-full">
            <RouterLink to="/installations">
              View All Installations
            </RouterLink>
          </Button>
        </CardFooter>
      </Card>
    </div>
  </div>
</template>
