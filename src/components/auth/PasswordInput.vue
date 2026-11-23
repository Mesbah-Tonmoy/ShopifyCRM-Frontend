<script setup lang="ts">
import { ref } from 'vue';
import { Eye, EyeOff } from '@lucide/vue';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';

/** A password field with a show/hide toggle. */
defineProps<{
  id: string;
  autocomplete: 'current-password' | 'new-password';
  placeholder?: string;
  required?: boolean;
  invalid?: boolean;
}>();

const model = defineModel<string>({ default: '' });
const visible = ref(false);
</script>

<template>
  <InputGroup>
    <InputGroupInput
      :id="id"
      v-model="model"
      :name="id"
      :type="visible ? 'text' : 'password'"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :required="required"
      :aria-invalid="invalid || undefined"
      spellcheck="false"
      autocapitalize="off"
    />
    <InputGroupAddon align="inline-end">
      <InputGroupButton
        size="icon-xs"
        :title="visible ? 'Hide password' : 'Show password'"
        :aria-label="visible ? 'Hide password' : 'Show password'"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        <EyeOff v-if="visible" />
        <Eye v-else />
      </InputGroupButton>
    </InputGroupAddon>
  </InputGroup>
</template>
