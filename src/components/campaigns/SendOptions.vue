<template>
  <Card class="gap-0 p-6">
    <h2 class="font-heading text-base font-medium">Send or schedule</h2>
    <p class="mt-1 mb-5 text-sm text-muted-foreground">Send it right now, or pick a time in the future.</p>

    <div class="flex flex-col gap-3" role="radiogroup" aria-label="When to send">
      <template v-for="option in OPTIONS" :key="option.mode">
        <label
          class="flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input type="radio" name="send-mode" class="sr-only" :value="option.mode" :checked="timing.send_mode === option.mode" @change="timing = withMode(timing, option.mode)" />
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><component :is="option.icon" class="size-4" /></span>
          <span class="min-w-0 flex-1 text-sm">
            <span class="block font-medium">{{ option.label }}</span>
            <span class="block text-muted-foreground">{{ option.hint }}</span>
          </span>
        </label>

        <div v-if="option.mode === 'later' && timing.send_mode === 'later'" class="flex flex-col gap-4 px-1 pb-3 sm:pl-14">
          <div class="flex flex-wrap gap-4">
            <Field class="w-auto min-w-0 flex-[1_1_13rem]">
              <FieldLabel for="send-later-at">Date and time</FieldLabel>
              <Input id="send-later-at" type="datetime-local" :model-value="timing.local_send_at ?? ''" :aria-invalid="!!problem" @update:model-value="setLocal" />
            </Field>
            <Field class="w-auto min-w-0 flex-[1_1_13rem]">
              <FieldLabel for="send-later-zone">Time zone</FieldLabel>
              <SelectInput id="send-later-zone" v-model="timing.schedule_timezone" :options="laterZones" select-class="w-full" />
            </Field>
          </div>
          <p v-if="problem" class="text-sm text-destructive">{{ problem }}</p>
          <p v-else-if="yourTime" class="text-sm font-medium">{{ yourTime }}</p>
          <p class="text-sm text-muted-foreground">Every store gets it at this one moment. It goes to whoever is in the audience then.</p>
        </div>

        <div v-if="option.mode === 'timezones' && timing.send_mode === 'timezones'" class="flex flex-col gap-6 px-1 pb-3 sm:pl-14">
          <Field>
            <FieldLabel for="send-zones-at">Local time in each store</FieldLabel>
            <Input id="send-zones-at" type="datetime-local" class="max-w-64" :model-value="timing.local_send_at ?? ''" :aria-invalid="!!problem" @update:model-value="setLocal" />
            <FieldError v-if="problem">{{ problem }}</FieldError>
          </Field>

          <FieldSet class="gap-3">
            <FieldLegend variant="label">Stores with no known time zone</FieldLegend>
            <p v-if="preview" class="text-sm text-muted-foreground">{{ unknownText }}</p>
            <RadioGroup :model-value="timing.fallback_timezone === null ? 'skip' : 'zone'" class="gap-3" @update:model-value="setFallback">
              <div class="flex flex-wrap items-center gap-3 text-sm">
                <RadioGroupItem id="fallback-zone" value="zone" />
                <Label for="fallback-zone" class="font-normal">Send at that time in</Label>
                <SelectInput :model-value="fallbackZone" :options="fallbackZones" select-class="w-52" aria-label="Fallback time zone" @update:model-value="(zone) => (timing.fallback_timezone = fallbackZone = zone)" />
              </div>
              <div class="flex items-center gap-3">
                <RadioGroupItem id="fallback-skip" value="skip" />
                <Label for="fallback-skip" class="font-normal">Leave them out of this campaign</Label>
              </div>
            </RadioGroup>
          </FieldSet>

          <div v-if="!problem" class="flex flex-col gap-3">
            <div class="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span class="font-medium">How it goes out</span>
              <span class="text-muted-foreground">{{ spanText }}</span>
            </div>
            <p v-if="failed" class="text-sm text-muted-foreground">
              Could not load the time zones.
              <Button variant="link" size="sm" class="h-auto p-0" @click="loadPreview">Try again</Button>
            </p>
            <div v-else-if="!preview" class="flex justify-center py-6"><Spinner /></div>
            <p v-else-if="!preview.zones.length" class="text-sm text-muted-foreground">
              {{ preview.unknown ? 'Nobody would get it: none of these stores has a known time zone.' : 'No stores in the audience yet.' }}
            </p>
            <template v-else>
              <p class="text-sm text-muted-foreground">{{ largestText }}</p>
              <div class="custom-scrollbar max-h-72 overflow-auto rounded-xl border">
                <TimezoneTable :zones="preview.zones" compact />
              </div>
            </template>
          </div>
        </div>
      </template>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { CalendarClock, Earth, Send } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import SelectInput from '@/components/common/SelectInput.vue';
import { campaignService, type CampaignAudience, type SendTiming, type TimezonePreview } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import { browserTimezone, momentIn, zoneOptions } from '@/utils/timezone';
import TimezoneTable from './TimezoneTable.vue';
import { formatCount, plural } from './campaignMeta';
import { timingProblem, withMode } from './sendTiming';

/** The "Send or schedule" card of the Review step: now, at one moment, or by time zone. */
const props = defineProps<{ audience: CampaignAudience }>();
const timing = defineModel<SendTiming>({ required: true });

const OPTIONS = [
  { mode: 'now', icon: Send, label: 'Send now', hint: 'To all stores at once, in the background.' },
  { mode: 'later', icon: CalendarClock, label: 'Send later', hint: 'To all stores at one moment you choose.' },
  { mode: 'timezones', icon: Earth, label: 'Based on time zones', hint: "At the same local time in every store's own time zone. Set it up 24 hours ahead." },
] as const;

const setLocal = (value: string | number) => (timing.value.local_send_at = String(value) || null);
const problem = computed(() => timingProblem(timing.value));

/* -- Send later -- */
const laterMoment = computed(() =>
  timing.value.local_send_at ? momentIn(timing.value.local_send_at, timing.value.schedule_timezone) : undefined);
// Labels carry the offset on the day of sending, which daylight saving may change.
const laterZones = computed(() => zoneOptions(timing.value.schedule_timezone, problem.value ? undefined : laterMoment.value));
const yourTime = computed(() =>
  timing.value.schedule_timezone === browserTimezone || !laterMoment.value
    ? ''
    : `That is ${formatDateTime(laterMoment.value.toISOString())} your time.`);

/* -- Based on time zones -- */
// Kept while "Leave them out" is picked, to come back to.
const fallbackZone = ref(timing.value.fallback_timezone ?? 'America/New_York');
const fallbackZones = computed(() => zoneOptions(fallbackZone.value));
const setFallback = (choice: unknown) => (timing.value.fallback_timezone = choice === 'skip' ? null : fallbackZone.value);

const preview = ref<TimezonePreview | null>(null);
const failed = ref(false);
let timer: number | undefined;
let request = 0;

const loadPreview = async () => {
  const { send_mode, local_send_at, fallback_timezone } = timing.value;
  if (send_mode !== 'timezones' || !local_send_at || problem.value) return;
  const current = ++request;
  failed.value = false;
  try {
    const { data } = await campaignService.timezonePreview({ audience: props.audience, local_send_at, fallback_timezone });
    if (current === request) preview.value = data;
  } catch {
    if (current === request) failed.value = true;
  }
};

watch(
  () => JSON.stringify([props.audience, timing.value.send_mode, timing.value.local_send_at, timing.value.fallback_timezone]),
  () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(loadPreview, 400);
  },
  { immediate: true },
);
onBeforeUnmount(() => window.clearTimeout(timer));

const unknownText = computed(() => {
  const { known, unknown } = preview.value!;
  if (!unknown) return `We know the time zone of ${known === 1 ? 'the one store' : `all ${plural(known, 'store')}`} in the audience.`;
  return known
    ? `We know the time zone of ${formatCount(known)} of these ${plural(known + unknown, 'store')}. The other ${formatCount(unknown)} need a rule.`
    : `We do not know the time zone of any of these ${plural(unknown, 'store')} yet. Their apps have not sent it.`;
});

const spanText = computed(() => {
  const zones = preview.value?.zones ?? [];
  if (zones.length < 2) return '';
  const hours = Math.round((new Date(zones[zones.length - 1]!.at).getTime() - new Date(zones[0]!.at).getTime()) / 3_600_000);
  return hours ? `Over about ${plural(hours, 'hour')}` : '';
});

const largestText = computed(() => {
  const largest = [...(preview.value?.zones ?? [])].sort((a, b) => b.stores - a.stores)[0];
  return largest ? `The largest group, ${plural(largest.stores, 'store')}, gets it ${formatDateTime(largest.at)} your time.` : '';
});
</script>
