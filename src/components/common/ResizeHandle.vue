<template>
  <div
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    :aria-label="label"
    :aria-valuemin="MIN"
    :aria-valuemax="MAX"
    :aria-valuenow="Math.round(percent)"
    title="Drag to resize. Double-click for equal halves."
    class="group -mx-4 flex w-4 shrink-0 cursor-col-resize touch-none items-center justify-center outline-none"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="dragging = false"
    @pointercancel="dragging = false"
    @dblclick="percent = 50"
    @keydown="onKey"
  >
    <span
      :class="cn(
        'h-12 w-1 rounded-full bg-border transition-[background-color,height] group-hover:h-18 group-hover:bg-primary group-focus-visible:h-18 group-focus-visible:bg-primary group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background motion-reduce:transition-none',
        dragging && 'h-18 bg-primary',
      )"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { cn } from '@/lib/utils';

/**
 * The bar between two panes, to drag them wider or narrower. It lies in the
 * 1rem gap of its flex row (gap-4), and gives the share of the left pane in
 * percent.
 */
defineProps<{ label: string }>();
const percent = defineModel<number>({ required: true });

const MIN = 25;
const MAX = 75;
const dragging = ref(false);

const set = (value: number) => (percent.value = Math.min(MAX, Math.max(MIN, value)));

const start = (event: PointerEvent) => {
  if (event.button) return;
  // No text selection, and no focus ring that stays after the drag.
  event.preventDefault();
  // Keeps the pointer while it is over the frame of a preview.
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  dragging.value = true;
};
const move = (event: PointerEvent) => {
  if (!dragging.value) return;
  const row = (event.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
  set(((event.clientX - row.left) / row.width) * 100);
};

const onKey = (event: KeyboardEvent) => {
  const next = { ArrowLeft: percent.value - 5, ArrowRight: percent.value + 5, Home: MIN, End: MAX, Enter: 50 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  set(next);
};
</script>
