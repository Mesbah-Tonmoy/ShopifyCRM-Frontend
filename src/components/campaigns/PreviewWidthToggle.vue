<template>
  <ToggleGroup :model-value="width" type="single" variant="outline" size="sm" aria-label="Preview width" @update:model-value="pick">
    <ToggleGroupItem value="desktop" aria-label="Desktop width" title="Desktop width"><Monitor /></ToggleGroupItem>
    <ToggleGroupItem value="mobile" aria-label="Mobile width" title="Mobile width"><Smartphone /></ToggleGroupItem>
  </ToggleGroup>
</template>

<script setup lang="ts">
import { Monitor, Smartphone } from '@lucide/vue';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const width = defineModel<'desktop' | 'mobile'>({ required: true });
/** Clicking the one that is on gives an empty value; one always stays on. */
const pick = (value: unknown) => {
  if (value === 'desktop' || value === 'mobile') width.value = value;
};
</script>
