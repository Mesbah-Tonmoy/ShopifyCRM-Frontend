<template>
  <ul class="flex flex-col text-sm">
    <li v-for="country in countries" :key="country.code" class="flex items-center gap-3 border-b px-6 py-3 last:border-b-0">
      <span class="w-32 shrink-0 truncate" :title="countryName(country.code) ?? undefined">{{ countryName(country.code) }}</span>
      <span class="h-1.5 flex-1">
        <span class="block h-full min-w-1 rounded-r-full bg-primary/70" :style="{ width: `${(country.stores / most) * 100}%` }" />
      </span>
      <span class="w-10 text-right font-semibold tabular-nums">{{ country.stores.toLocaleString() }}</span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { countryName } from '@/utils/country';
import type { CountryCount } from './countries';

/** Countries with a bar and a count, in the order given. */
const props = defineProps<{ countries: CountryCount[] }>();

const most = computed(() => Math.max(1, ...props.countries.map((country) => country.stores)));
</script>
