<template>
  <span
    class="block h-1.5 shrink-0 overflow-hidden rounded-full bg-muted"
    role="progressbar"
    :aria-valuenow="percent"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="label ?? `${percent}% done`"
  >
    <span class="block h-full rounded-full bg-primary transition-[width] duration-500" :style="{ width: `${percent}%` }" />
  </span>
</template>

<script setup lang="ts">
/** A thin bar that fills up. Give it a width with a class. */
defineProps<{
  /** 0 to 100. */
  percent: number;
  label?: string;
}>();
</script>
