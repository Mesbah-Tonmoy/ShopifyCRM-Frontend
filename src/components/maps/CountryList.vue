<template>
  <ul class="flex flex-col text-sm">
    <li v-for="country in countries" :key="country.code" class="border-b last:border-b-0">
      <component
        :is="selectable ? 'button' : 'div'"
        :type="selectable ? 'button' : undefined"
        :aria-pressed="selectable ? selected === country.code : undefined"
        :class="
          cn(
            'flex w-full items-center gap-3 px-6 py-3 text-left outline-none',
            selectable && 'transition-colors hover:bg-muted/50 focus-visible:bg-muted',
            selectable && selected === country.code && 'bg-muted',
          )
        "
        @click="selectable && (selected = selected === country.code ? null : country.code)"
      >
        <span class="w-32 shrink-0 truncate" :title="countryName(country.code) ?? undefined">{{ countryName(country.code) }}</span>
        <span class="h-1.5 flex-1">
          <span class="block h-full min-w-1 rounded-r-full bg-primary/70" :style="{ width: `${(country.stores / most) * 100}%` }" />
        </span>
        <span class="w-10 text-right font-semibold tabular-nums">{{ country.stores.toLocaleString() }}</span>
      </component>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import { countryName } from '@/utils/country';
import type { CountryCount } from './countries';

/** Countries with a bar and a count, in the order given. `selectable` makes each a toggle, shared with a WorldMap. */
const props = withDefaults(defineProps<{ countries: CountryCount[]; selectable?: boolean }>(), { selectable: false });
const selected = defineModel<string | null>('selected', { default: null });

const most = computed(() => Math.max(1, ...props.countries.map((country) => country.stores)));
</script>
