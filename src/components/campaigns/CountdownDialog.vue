<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
      <DialogHeader class="border-b px-6 py-5 sm:px-8">
        <DialogTitle>Countdown</DialogTitle>
        <DialogDescription class="sr-only">When it ends, and how it looks.</DialogDescription>
      </DialogHeader>

      <div class="custom-scrollbar flex min-h-0 flex-1 flex-wrap overflow-y-auto">
        <div class="flex min-w-0 flex-[1_1_22rem] flex-col gap-6 p-6 sm:p-8">
          <Field :data-invalid="!!dateProblem || undefined">
            <FieldLabel for="countdown-date">Counts down to</FieldLabel>
            <div class="flex flex-wrap gap-3">
              <Input id="countdown-date" v-model="config.date" type="date" class="w-44" :min="dayFromNow()" :aria-invalid="!!dateProblem" />
              <Input v-model="config.time" type="time" class="w-32" aria-label="End time" :aria-invalid="!!dateProblem" />
            </div>
            <FieldError v-if="dateProblem">{{ dateProblem }}</FieldError>
          </Field>

          <FieldSet class="gap-3">
            <FieldLegend variant="label">Time zone</FieldLegend>
            <RadioGroup v-model="config.mode" class="gap-3">
              <div class="flex items-center gap-3">
                <RadioGroupItem id="countdown-same" value="same" />
                <Label for="countdown-same" class="font-normal">Same moment for everyone</Label>
              </div>
              <div class="flex items-center gap-3">
                <RadioGroupItem id="countdown-local" value="local" />
                <Label for="countdown-local" class="font-normal">Each store's own time</Label>
              </div>
            </RadioGroup>
            <div class="flex flex-wrap items-center gap-3 text-sm">
              <Label for="countdown-zone" class="font-normal">{{ config.mode === 'same' ? 'In' : 'Stores with no known time zone' }}</Label>
              <SelectInput id="countdown-zone" v-model="config.timezone" :options="zones" select-class="w-64 max-w-full" />
            </div>
          </FieldSet>

          <FieldSet class="gap-3">
            <FieldLegend variant="label">Show</FieldLegend>
            <ToggleGroup type="multiple" variant="outline" size="sm" :spacing="2" class="flex-wrap" aria-label="Show" :model-value="config.units" @update:model-value="setUnits">
              <ToggleGroupItem v-for="unit in COUNTDOWN_UNITS" :key="unit.value" :value="unit.value" :class="CHIP">{{ unit.label }}</ToggleGroupItem>
            </ToggleGroup>
          </FieldSet>

          <FieldSet class="gap-3">
            <FieldLegend variant="label">Colours</FieldLegend>
            <div class="flex flex-wrap gap-5">
              <label v-for="colour in COLOURS" :key="colour.key" class="flex items-center gap-2 text-sm">
                <input v-model="config[colour.key]" type="color" class="size-8 cursor-pointer rounded-lg border bg-transparent p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />
                {{ colour.label }}
              </label>
            </div>
          </FieldSet>

          <FieldSet class="gap-3">
            <FieldLegend variant="label">Spacing</FieldLegend>
            <ToggleGroup type="single" variant="outline" size="sm" :spacing="2" class="flex-wrap" aria-label="Spacing" :model-value="preset" @update:model-value="setPreset">
              <ToggleGroupItem v-for="item in SPACING_PRESETS" :key="item.label" :value="item.label" :class="CHIP">{{ item.label }}</ToggleGroupItem>
            </ToggleGroup>
            <div class="flex flex-col gap-3">
              <label v-for="space in COUNTDOWN_SPACING" :key="space.key" class="flex items-center gap-4 text-sm">
                <span class="w-28 shrink-0 sm:w-40">{{ space.label }}</span>
                <input
                  v-model.number="config.spacing[space.key]"
                  type="range"
                  min="0"
                  :max="space.max"
                  step="2"
                  class="w-0 min-w-0 flex-1 cursor-pointer rounded-full accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                />
                <span class="w-12 shrink-0 text-right text-muted-foreground tabular-nums">{{ config.spacing[space.key] }} px</span>
              </label>
            </div>
          </FieldSet>

          <Field :data-invalid="!!messageProblem || undefined">
            <FieldLabel for="countdown-after">After it ends</FieldLabel>
            <SelectInput id="countdown-after" v-model="config.after" :options="AFTER" select-class="w-full" />
            <Input v-if="config.after === 'message'" v-model="config.message" maxlength="40" aria-label="Message after it ends" :aria-invalid="!!messageProblem" />
            <FieldError v-if="messageProblem">{{ messageProblem }}</FieldError>
            <FieldDescription>Emails already sent show this too, the next time they load the image.</FieldDescription>
          </Field>

          <Field>
            <FieldLabel for="countdown-text">Date as text, under the countdown</FieldLabel>
            <Input id="countdown-text" v-model="config.text" maxlength="150" :placeholder="COUNTDOWN_TEXT" />
            <FieldDescription>Always shown, because some inboxes block or freeze the image. {date}, {time} and {zone} are filled in.</FieldDescription>
          </Field>
        </div>

        <div class="min-w-0 flex-[1_1_22rem] border-t bg-muted/50 p-6 sm:p-8 md:border-t-0 md:border-l">
          <!-- Stays in sight while the settings scroll. -->
          <div class="flex flex-col gap-4 md:sticky md:top-8">
            <div class="flex items-center gap-2">
              <h3 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">How readers see it</h3>
              <Spinner v-if="loading" class="size-3.5 text-muted-foreground" />
            </div>
            <ToggleGroup type="single" variant="outline" size="sm" :spacing="2" class="flex-wrap" aria-label="How readers see it" :model-value="view" @update:model-value="setView">
              <ToggleGroupItem v-for="item in VIEWS" :key="item.value" :value="item.value" :class="CHIP">{{ item.label }}</ToggleGroupItem>
            </ToggleGroup>

            <!-- An email is light in both of the app's themes. -->
            <div class="overflow-hidden rounded-xl border bg-white px-5 py-4 text-black/25">
              <div class="flex flex-col gap-2" aria-hidden="true"><span class="h-2 w-full rounded-full bg-current" /><span class="h-2 w-2/3 rounded-full bg-current" /></div>
              <div class="min-h-24 text-center" :style="{ paddingTop: `${config.spacing.above}px`, paddingBottom: `${config.spacing.below}px` }">
                <template v-if="preview">
                  <p v-if="view === 'blocked'" class="border border-dashed border-current px-3 py-2 text-left text-sm text-black/70">{{ preview.text }}</p>
                  <img v-else :src="preview[view]" :alt="preview.text" class="mx-auto block h-auto w-full max-w-[420px]" />
                  <p class="text-sm/5" :style="{ marginTop: `${config.spacing.text}px`, color: config.text_colour, fontFamily: 'Arial, Helvetica, sans-serif' }">{{ preview.text }}</p>
                </template>
              </div>
              <div class="mx-auto h-9 w-36 rounded-full bg-current" aria-hidden="true" />
            </div>
            <p class="text-sm text-muted-foreground">{{ note }}</p>
            <p v-if="previewError" class="text-sm text-destructive">{{ previewError }}</p>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap justify-end gap-2 border-t px-6 py-4">
        <Button v-if="tasks?.remove" variant="ghost" class="mr-auto text-destructive hover:text-destructive" :disabled="busy" @click="run(tasks.remove)"><Trash2 />Remove</Button>
        <Button variant="outline" :disabled="busy" @click="open = false">Cancel</Button>
        <Button :disabled="busy || !!problem" @click="save">
          <Spinner v-if="busy" />
          {{ existing ? 'Save' : 'Add countdown' }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { Trash2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import SelectInput from '@/components/common/SelectInput.vue';
import { campaignService, type CountdownConfig, type CountdownPreview, type CountdownUnit } from '@/services/campaignService';
import { errorMessage } from '@/utils/errors';
import { zoneOptions } from '@/utils/timezone';
import { CHIP } from './campaignMeta';
import { COUNTDOWN_SPACING, COUNTDOWN_TEXT, COUNTDOWN_UNITS, SPACING_PRESETS, countdownProblem, defaultCountdown, type CountdownTasks } from './countdown';
import { dayFromNow } from './newInstalls';

/**
 * The settings of a countdown, next to how it looks in different inboxes: the
 * images are drawn by what draws them for readers. Open it with edit().
 */
type View = 'running' | 'frozen' | 'blocked' | 'ended';

const COLOURS = [
  { key: 'background', label: 'Background' },
  { key: 'numbers', label: 'Numbers' },
  { key: 'labels', label: 'Labels' },
  { key: 'text_colour', label: 'Date text' },
] as const;
const AFTER: { value: CountdownConfig['after']; label: string }[] = [
  { value: 'message', label: 'Show a message' },
  { value: 'zeros', label: 'Show zeros' },
  { value: 'hide', label: 'Show nothing' },
];
const VIEWS: { value: View; label: string }[] = [
  { value: 'running', label: 'Most inboxes' },
  { value: 'frozen', label: 'Image frozen' },
  { value: 'blocked', label: 'Images off' },
  { value: 'ended', label: 'After it ends' },
];
const NOTES: Record<View, string> = {
  running: 'The CRM draws the image fresh each time the email is opened, so it starts from the right number.',
  frozen: 'Outlook on Windows shows only the first frame, and Gmail may keep an earlier copy. The numbers can be behind; the date below them stays right.',
  blocked: 'With images off, readers see the end date as text in place of the image, and again below it.',
  ended: 'What appears when someone opens the email after the end date.',
};

const open = ref(false);
const config = ref<CountdownConfig>(defaultCountdown());
const existing = ref(false);
const tasks = shallowRef<CountdownTasks | null>(null);
const busy = ref(false);

const view = ref<View>('running');
const note = computed(() => NOTES[view.value]);
const preview = ref<CountdownPreview | null>(null);
const previewError = ref('');
const loading = ref(false);

const zones = computed(() => zoneOptions(config.value.timezone));
const problem = computed(() => countdownProblem(config.value));
const messageProblem = computed(() => (config.value.after === 'message' && !config.value.message.trim() ? 'Write what to show after it ends.' : ''));
const dateProblem = computed(() => (problem.value && problem.value !== messageProblem.value ? problem.value : ''));

const edit = (from: CountdownConfig | null, next: CountdownTasks) => {
  existing.value = !!from;
  config.value = from ? JSON.parse(JSON.stringify(from)) : defaultCountdown();
  tasks.value = next;
  view.value = 'running';
  preview.value = null;
  open.value = true;
  refresh(0);
};
defineExpose({ edit });

/* -- Choices -- */
/** The last one stays on. */
const setUnits = (value: unknown) => {
  const units = value as CountdownUnit[];
  if (units.length) config.value.units = COUNTDOWN_UNITS.map((unit) => unit.value).filter((unit) => units.includes(unit));
};
const setView = (value: unknown) => {
  if (value) view.value = value as View;
};
const preset = computed(() => SPACING_PRESETS.find(({ spacing }) => COUNTDOWN_SPACING.every(({ key }) => spacing[key] === config.value.spacing[key]))?.label ?? '');
const setPreset = (value: unknown) => {
  const picked = SPACING_PRESETS.find(({ label }) => label === value);
  if (picked) config.value.spacing = { ...picked.spacing };
};

/* -- Preview -- */
const payload = (): CountdownConfig => ({ ...config.value, message: config.value.message.trim(), text: config.value.text.trim() || COUNTDOWN_TEXT });

let timer: number | undefined;
let request = 0;
const refresh = (wait = 500) => {
  window.clearTimeout(timer);
  if (!config.value.date || !config.value.time || messageProblem.value) return;
  timer = window.setTimeout(async () => {
    const mine = ++request;
    loading.value = true;
    try {
      const { data } = await campaignService.previewCountdown(payload());
      if (mine !== request) return;
      preview.value = data;
      previewError.value = '';
    } catch (error) {
      if (mine === request) previewError.value = errorMessage(error, 'The preview could not be loaded.');
    } finally {
      if (mine === request) loading.value = false;
    }
  }, wait);
};
// The space around the image and the colour of the text are applied here.
watch(() => {
  const { spacing } = config.value;
  return JSON.stringify({ ...config.value, text_colour: null, spacing: [spacing.inside, spacing.between] });
}, () => open.value && refresh());
watch(open, (isOpen) => {
  if (isOpen) return;
  window.clearTimeout(timer);
  request++;
  loading.value = false;
});
onBeforeUnmount(() => window.clearTimeout(timer));

/* -- Done -- */
const run = async (task: () => Promise<boolean>) => {
  busy.value = true;
  try {
    if (await task()) open.value = false;
  } finally {
    busy.value = false;
  }
};
const save = () => run(() => tasks.value!.save(payload()));
</script>
