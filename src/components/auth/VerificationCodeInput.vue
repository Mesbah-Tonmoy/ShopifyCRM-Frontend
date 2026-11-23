<script setup lang="ts">
import { Input } from '@/components/ui/input';

/**
 * A 6-digit one-time code field. `one-time-code` lets phones offer the code
 * from an SMS/email straight from the keyboard; non-digits are dropped.
 */
defineProps<{
  id: string;
  invalid?: boolean;
  autofocus?: boolean;
}>();

const model = defineModel<string>({ default: '' });

const onInput = (event: Event) => {
  const value = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6);
  model.value = value;
  (event.target as HTMLInputElement).value = value;
};
</script>

<template>
  <Input
    :id="id"
    :model-value="model"
    :name="id"
    type="text"
    inputmode="numeric"
    autocomplete="one-time-code"
    pattern="\d{6}"
    maxlength="6"
    placeholder="123456"
    :autofocus="autofocus"
    :aria-invalid="invalid || undefined"
    class="h-11 text-center font-mono text-lg tracking-[0.5em]"
    required
    @input="onInput"
  />
</template>
