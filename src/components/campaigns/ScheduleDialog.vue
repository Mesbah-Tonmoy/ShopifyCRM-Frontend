<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { formatDateTime } from '@/utils/date';

/**
 * Pick when a campaign goes out. The time is the browser's local time; it is
 * sent as an ISO timestamp with its offset, so the server stores the exact
 * moment.
 */
const props = defineProps<{
  /** e.g. "1,083 stores" - who it would go to if sent now. */
  audienceLabel: string;
  busy: boolean;
  /** From the server (e.g. a time in the past). */
  error?: string | null;
}>();

const emit = defineEmits<{ confirm: [at: string] }>();

const open = defineModel<boolean>('open', { required: true });

const pad = (value: number) => String(value).padStart(2, '0');
/** A Date as the value of a datetime-local input, in local time. */
const toLocalInput = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

const value = ref('');
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

// Default: a round hour, about an hour from now.
watch(open, (isOpen) => {
  if (!isOpen) return;
  const next = new Date(Date.now() + 15 * 60_000);
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  value.value = toLocalInput(next);
});

const minValue = computed(() => toLocalInput(new Date(Date.now() + 5 * 60_000)));
const picked = computed(() => (value.value ? new Date(value.value) : null));
const tooSoon = computed(() => !!picked.value && picked.value.getTime() < Date.now() + 2 * 60_000);

const submit = () => {
  if (!picked.value || tooSoon.value) return;
  emit('confirm', picked.value.toISOString());
};
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="p-8 sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Schedule this campaign</DialogTitle>
        <DialogDescription>
          It goes out on its own at this time, to whoever is in the audience then (now {{ audienceLabel }}). It can't be edited
          while scheduled; unschedule it first.
        </DialogDescription>
      </DialogHeader>

      <form id="campaignScheduleForm" @submit.prevent="submit">
        <FieldGroup>
          <Field :data-invalid="tooSoon || !!props.error || undefined">
            <FieldLabel for="campaign-schedule-at">Send at</FieldLabel>
            <Input id="campaign-schedule-at" v-model="value" type="datetime-local" :min="minValue" required />
            <FieldDescription>
              Your time zone ({{ timezone }}).<template v-if="picked && !tooSoon"> {{ formatDateTime(picked.toISOString()) }}.</template>
            </FieldDescription>
            <FieldError v-if="tooSoon">Pick a time at least a couple of minutes from now.</FieldError>
            <FieldError v-else-if="props.error">{{ props.error }}</FieldError>
          </Field>
        </FieldGroup>
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" size="lg" class="flex-1" @click="open = false">Cancel</Button>
        <Button type="submit" form="campaignScheduleForm" size="lg" class="flex-1" :disabled="busy || !picked || tooSoon">
          <Spinner v-if="busy" />
          Schedule
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
