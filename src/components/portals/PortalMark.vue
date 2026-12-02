<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

/**
 * A portal's tile icon: its initials on a muted square. Portals register no
 * logo, and initials stay legible in both themes.
 */
const props = defineProps<{
  name: string;
  class?: HTMLAttributes['class'];
}>();

const initials = computed(() =>
  props.name
    .replace(/\bportal\b/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('') || props.name.slice(0, 1).toUpperCase(),
);
</script>

<template>
  <div
    aria-hidden="true"
    :class="cn('flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted font-heading text-sm font-semibold text-foreground', props.class)"
  >
    {{ initials }}
  </div>
</template>
