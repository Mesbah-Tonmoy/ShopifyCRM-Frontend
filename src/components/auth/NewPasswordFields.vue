<script setup lang="ts">
import { computed } from 'vue';
import { Check, Circle } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { passwordRules, passwordStrength } from '@/lib/password';
import { toneDotClasses } from '@/lib/tones';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import PasswordInput from '@/components/auth/PasswordInput.vue';

/**
 * "New password" + "Confirm password", with the rules ticked off as the user
 * types and a strength meter. Used by every place a password is chosen:
 * invite, reset, first-time setup and the Security page.
 */
const props = withDefaults(
  defineProps<{
    /** Server-side messages for `password`, e.g. "found in a data breach". */
    errors?: string[];
    label?: string;
    idPrefix?: string;
  }>(),
  { label: 'New password', idPrefix: 'new' },
);

const password = defineModel<string>('password', { default: '' });
const confirmation = defineModel<string>('confirmation', { default: '' });

const rules = computed(() => passwordRules(password.value));
const strength = computed(() => passwordStrength(password.value));
const mismatch = computed(() => !!confirmation.value && confirmation.value !== password.value);

const strengthClass = computed(
  () => toneDotClasses[strength.value.score <= 1 ? 'danger' : strength.value.score === 2 ? 'warning' : 'success'],
);
</script>

<template>
  <Field :data-invalid="!!props.errors?.length || undefined">
    <FieldLabel :for="`${idPrefix}-password`">{{ label }}</FieldLabel>
    <PasswordInput
      :id="`${idPrefix}-password`"
      v-model="password"
      autocomplete="new-password"
      required
      :invalid="!!props.errors?.length"
    />

    <!-- Strength meter -->
    <div v-if="password" class="flex items-center gap-3" aria-live="polite">
      <div class="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
        <span
          v-for="i in 4"
          :key="i"
          :class="cn('h-1 rounded-full transition-colors', i <= strength.score ? strengthClass : 'bg-muted')"
        />
      </div>
      <span class="w-16 text-right text-xs text-muted-foreground">{{ strength.label }}</span>
    </div>

    <ul class="grid gap-1 text-xs">
      <li
        v-for="rule in rules"
        :key="rule.label"
        :class="cn('flex items-center gap-1.5', rule.met ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')"
      >
        <Check v-if="rule.met" class="size-3.5" aria-hidden="true" />
        <Circle v-else class="size-3.5" aria-hidden="true" />
        {{ rule.label }}<span class="sr-only">{{ rule.met ? ' (done)' : ' (needed)' }}</span>
      </li>
    </ul>

    <FieldError v-if="props.errors?.length" :errors="props.errors" />
    <FieldDescription v-else class="text-xs">
      A long phrase is easier to remember and harder to guess. Passwords found in known data breaches are refused.
    </FieldDescription>
  </Field>

  <Field :data-invalid="mismatch || undefined">
    <FieldLabel :for="`${idPrefix}-password-confirmation`">Confirm password</FieldLabel>
    <PasswordInput
      :id="`${idPrefix}-password-confirmation`"
      v-model="confirmation"
      autocomplete="new-password"
      required
      :invalid="mismatch"
    />
    <FieldError v-if="mismatch">The passwords do not match.</FieldError>
  </Field>
</template>
