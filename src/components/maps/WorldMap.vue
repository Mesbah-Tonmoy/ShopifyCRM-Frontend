<template>
  <div class="flex flex-col gap-4">
    <VisSingleContainer :data="data" class="world-map aspect-[2/1] max-h-[380px] min-h-0 w-full" role="img" :aria-label="label">
      <VisTopoJSONMap :topojson="WorldMapTopoJSON" :area-id="(area: Area) => area.id" :area-color="(area: Area) => area.color" :events="events" disable-zoom :duration="0" />
      <VisTooltip :triggers="triggers" />
    </VisSingleContainer>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
      <span>{{ legendTitle }}</span>
      <span v-for="item in legend" :key="item.label" class="flex items-center gap-1.5">
        <span class="size-3 rounded-sm" :style="{ background: item.color }" />
        {{ item.label }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { VisSingleContainer, VisTooltip, VisTopoJSONMap } from '@unovis/vue';
import { TopoJSONMap } from '@unovis/ts';
import { WorldMapTopoJSON } from '@unovis/ts/maps';
import { escapeHtml } from '@/utils/confirm';
import { countryName } from '@/utils/country';
import { shadeOf, shadeSteps, type CountryCount } from './countries';

/**
 * The world, each country shaded by a count. Always shown beside a CountryList,
 * which has the numbers and is how the keyboard picks a country.
 */
const props = defineProps<{
  countries: CountryCount[];
  legendTitle: string;
  label: string;
  /** A count in words, for the tooltip: "12 stores clicked". */
  describe: (count: number) => string;
}>();

/** The picked country, in the text colour; null for none. Clicking picks one only where the page binds this. */
const selected = defineModel<string | null>('selected');

interface Area {
  id: string;
  color: string;
}

const steps = computed(() => shadeSteps(props.countries));
const counts = computed(() => new Map(props.countries.map((country) => [country.code.toUpperCase(), country.stores])));

const data = computed(() => ({
  areas: [
    ...props.countries.map<Area>(({ code, stores }) => ({
      id: code.toUpperCase(),
      color: code === selected.value ? 'var(--foreground)' : `var(--map-${shadeOf(stores, steps.value)})`,
    })),
    // A country with no stores can be picked too.
    ...(selected.value && !counts.value.has(selected.value) ? [{ id: selected.value, color: 'var(--foreground)' }] : []),
  ],
}));

const triggers = {
  [TopoJSONMap.selectors.feature]: (feature: { id: string }) =>
    `<strong>${escapeHtml(countryName(feature.id) ?? feature.id)}</strong><br>${escapeHtml(props.describe(counts.value.get(feature.id) ?? 0))}`,
};

const events = computed(() =>
  selected.value === undefined
    ? {}
    : { [TopoJSONMap.selectors.feature]: { click: (feature: { id: string }) => (selected.value = selected.value === feature.id ? null : feature.id) } });

const legend = computed(() => [
  { color: 'var(--map-0)', label: 'None known' },
  ...steps.value.map((from, index) => {
    const next = steps.value[index + 1];
    const range = next === undefined ? `${from} or more` : next - 1 === from ? `${from}` : `${from} to ${next - 1}`;
    return { color: `var(--map-${index + 1})`, label: range };
  }),
]);
</script>

<style scoped>
/* Also names the dark variables: the library reads those only under its own theme class. */
.world-map {
  --vis-map-feature-color: var(--map-0);
  --vis-map-boundary-color: var(--card);
  --vis-tooltip-background-color: var(--popover);
  --vis-tooltip-text-color: var(--popover-foreground);
  --vis-tooltip-border-color: var(--border);
  --vis-font-family: var(--font-sans);
}
</style>
