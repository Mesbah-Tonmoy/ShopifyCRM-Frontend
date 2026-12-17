<template>
  <div class="mb-6 flex flex-wrap items-start justify-between gap-4 sm:flex-nowrap">
    <div class="min-w-0">
      <h1 class="font-heading text-2xl font-semibold tracking-tight text-foreground">{{ title }}</h1>
      <p v-if="description" class="mt-1 text-sm text-muted-foreground">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-3 sm:shrink-0 sm:flex-nowrap">
      <slot name="actions"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  description?: string;
}>();
</script>
