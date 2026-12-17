<template>
  <div class="flex flex-col gap-5">
    <div class="flex flex-wrap items-center gap-3 text-sm">
      <Label :for="`${prefix}-delay`" class="font-normal">Send it</Label>
      <Input
        :id="`${prefix}-delay`"
        type="number"
        min="0"
        :max="MAX_DELAY"
        class="w-20"
        :model-value="Number.isNaN(settings.delay) ? '' : settings.delay"
        :aria-invalid="!!problem && settings.stop_on !== ''"
        @update:model-value="(value) => patch({ delay: value === '' ? NaN : Number(value) })"
      />
      <SelectInput :model-value="settings.unit" :options="UNITS" select-class="w-28" aria-label="Unit" @update:model-value="(unit) => patch({ unit })" />
      <span>after installing</span>
    </div>

    <FieldSet class="gap-3">
      <FieldLegend variant="label">Stop</FieldLegend>
      <RadioGroup :model-value="settings.stop_on === null ? 'never' : 'day'" class="gap-3" @update:model-value="setStop">
        <div class="flex items-center gap-3">
          <RadioGroupItem :id="`${prefix}-stop-never`" value="never" />
          <Label :for="`${prefix}-stop-never`" class="font-normal">When I turn it off</Label>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <RadioGroupItem :id="`${prefix}-stop-day`" value="day" />
          <Label :for="`${prefix}-stop-day`" class="font-normal">After</Label>
          <Input
            type="date"
            class="w-44"
            aria-label="Last day"
            :min="dayFromNow()"
            :model-value="settings.stop_on ?? lastDay"
            :disabled="settings.stop_on === null"
            @update:model-value="(value) => patch({ stop_on: String(value) })"
          />
        </div>
      </RadioGroup>
    </FieldSet>

    <p v-if="error || problem" class="text-sm text-destructive">{{ error || problem }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue';
import { FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import SelectInput from '@/components/common/SelectInput.vue';
import type { NewInstallSettings } from '@/services/campaignService';
import { browserTimezone } from '@/utils/timezone';
import { MAX_DELAY, dayFromNow, newInstallsProblem } from './newInstalls';

/** How long after installing, and until when: in Review and in the dialog on the campaign's page. */
defineProps<{ error?: string }>();
const settings = defineModel<NewInstallSettings>({ required: true });

const prefix = useId();

const UNITS: { value: NewInstallSettings['unit']; label: string }[] = [
  { value: 'hours', label: 'hours' },
  { value: 'days', label: 'days' },
  { value: 'weeks', label: 'weeks' },
];

const problem = computed(() => newInstallsProblem(settings.value));

// Kept while "When I turn it off" is picked, to come back to.
let lastDay = settings.value.stop_on || dayFromNow(30);

/** A day picked here is a day on this screen's calendar. */
const patch = (change: Partial<NewInstallSettings>) => {
  if (change.stop_on) lastDay = change.stop_on;
  settings.value = { ...settings.value, ...change, ...('stop_on' in change ? { timezone: browserTimezone } : {}) };
};
const setStop = (choice: unknown) => patch({ stop_on: choice === 'day' ? lastDay : null });
</script>
