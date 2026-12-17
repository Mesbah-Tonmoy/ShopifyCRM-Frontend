<template>
  <div>
    <PageHeader title="Store locations" description="Where the stores using your apps are." />

    <div class="mb-4 flex flex-wrap items-center gap-3">
      <SelectInput v-model="appId" :options="appOptions" select-class="w-48" aria-label="App" />
      <SelectInput v-model="status" :options="STATUS_OPTIONS" select-class="w-44" aria-label="Status" />
    </div>

    <AppAlert v-if="failed" tone="danger" title="Could not load the store locations">
      <Button variant="outline" size="sm" class="mt-2" @click="load"><RotateCcw />Try again</Button>
    </AppAlert>

    <div v-else-if="!locations" class="flex flex-wrap gap-6">
      <Skeleton class="h-[480px] min-w-0 flex-[2_1_30rem] rounded-2xl" />
      <Skeleton class="h-[480px] min-w-0 flex-[1_1_20rem] rounded-2xl" />
    </div>

    <Card v-else-if="!locations.countries.length" class="p-0">
      <Empty class="py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Earth /></EmptyMedia>
          <EmptyTitle>{{ locations.total ? 'No countries known yet' : 'No stores here' }}</EmptyTitle>
          <EmptyDescription>
            {{
              locations.total
                ? `The country of ${locations.total === 1 ? 'this store' : `all ${locations.total.toLocaleString()} stores`} is unknown so far. A country appears here as soon as an app sends it, for example on the next install.`
                : 'No store matches this app and status.'
            }}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </Card>

    <div v-else class="flex flex-wrap items-stretch gap-6">
      <Card class="min-w-0 flex-[2_1_30rem] gap-5 p-6">
        <dl class="flex flex-wrap gap-x-10 gap-y-3">
          <div v-for="stat in stats" :key="stat.label">
            <dt class="text-sm text-muted-foreground">{{ stat.label }}</dt>
            <dd class="font-heading text-2xl font-semibold tabular-nums">{{ stat.value.toLocaleString() }}</dd>
          </div>
        </dl>
        <WorldMap
          v-model:selected="selected"
          :countries="locations.countries"
          legend-title="Stores"
          label="World map shaded by the number of stores. The country list has the same numbers."
          :describe="describe"
        />
        <div v-if="selected" class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
          <span><span class="font-medium">{{ countryName(selected) }}</span>, {{ describe(selectedStores) }}</span>
          <span class="flex items-center gap-3">
            <Button v-if="selectedStores" variant="outline" size="sm" as-child>
              <RouterLink :to="{ name: 'installations', query: installationsQuery(selected) }">Show in Installations</RouterLink>
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Clear" @click="selected = null"><X /></Button>
          </span>
        </div>
      </Card>

      <Card class="min-w-0 flex-[1_1_20rem] gap-0 overflow-hidden py-0">
        <h2 class="border-b px-6 py-4 font-heading text-base font-semibold">Countries</h2>
        <div v-if="locations.unknown" class="border-b bg-muted/40 px-6 py-4 text-sm">
          <div class="flex items-baseline justify-between gap-3">
            <span class="font-medium">Unknown</span>
            <span class="font-semibold tabular-nums">{{ locations.unknown.toLocaleString() }}</span>
          </div>
          <p class="mt-1 text-muted-foreground">Their apps have not sent a country yet. This shrinks as the apps send it and stores reinstall.</p>
        </div>
        <div class="custom-scrollbar max-h-[470px] overflow-auto">
          <CountryList v-model:selected="selected" :countries="locations.countries" selectable />
        </div>
      </Card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { Earth, RotateCcw, X } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import AppAlert from '@/components/common/AppAlert.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import SelectInput from '@/components/common/SelectInput.vue';
import CountryList from '@/components/maps/CountryList.vue';
import WorldMap from '@/components/maps/WorldMap.vue';
import type { CountryCount } from '@/components/maps/countries';
import { apiService } from '@/config/api';
import { useAppsStore } from '@/stores/apps';
import { countryName } from '@/utils/country';
import { toQuery } from '@/utils/query';

interface StoreLocations {
  countries: CountryCount[];
  /** Stores whose apps have not sent a country. */
  unknown: number;
  total: number;
}

const appsStore = useAppsStore();

const appId = ref<number | null>(null);
const appOptions = computed(() => [{ value: null as number | null, label: 'All apps' }, ...appsStore.appOptions]);

const STATUS_OPTIONS = [
  { value: 1 as number | null, label: 'Installed' },
  { value: 0, label: 'Uninstalled' },
  { value: null, label: 'All stores' },
];
const status = ref<number | null>(1);

const locations = ref<StoreLocations | null>(null);
const failed = ref(false);
const selected = ref<string | null>(null);

let request = 0;
const load = async () => {
  const current = ++request;
  failed.value = false;
  try {
    const { data } = await apiService.get<StoreLocations>(
      `/installations/locations${toQuery({ app_id: appId.value ?? undefined, is_active: status.value ?? undefined })}`,
    );
    if (current === request) locations.value = data;
  } catch {
    if (current === request) failed.value = true;
  }
};

watch([appId, status], load);
onMounted(() => {
  load();
  // The Apps page may have left a single page of them in the store.
  appsStore.fetchApps(1, 100);
});

const describe = (count: number) => (count ? `${count.toLocaleString()} ${count === 1 ? 'store' : 'stores'}` : 'no stores known');
const selectedStores = computed(() => locations.value?.countries.find((country) => country.code === selected.value)?.stores ?? 0);

const stats = computed(() => {
  const { countries, total, unknown } = locations.value!;
  return [
    { label: 'Stores', value: total },
    { label: 'Country known', value: total - unknown },
    { label: 'Countries', value: countries.length },
  ];
});

const installationsQuery = (country: string) => ({
  country,
  ...(appId.value === null ? {} : { app_id: String(appId.value) }),
  ...(status.value === null ? {} : { status: status.value ? 'installed' : 'uninstalled' }),
});
</script>
