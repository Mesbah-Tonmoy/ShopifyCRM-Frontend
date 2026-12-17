<template>
  <button
    type="button"
    :aria-pressed="version.id === current"
    :disabled="disabled"
    class="inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-60 aria-pressed:border-primary aria-pressed:bg-primary/5"
    @click="version.id !== current && emit('use', version.id)"
  >
    <LayoutTemplate class="size-3.5 shrink-0" />
    <span class="truncate">Version {{ version.number }}{{ version.note ? `: ${version.note}` : '' }}</span>
  </button>
</template>

<script setup lang="ts">
import { LayoutTemplate } from '@lucide/vue';
import type { DesignVersion } from '@/services/campaignService';

/** A version in the conversation; click to use it. */
defineProps<{ version: DesignVersion; current: number | null; disabled?: boolean }>();
const emit = defineEmits<{ use: [id: number] }>();
</script>
