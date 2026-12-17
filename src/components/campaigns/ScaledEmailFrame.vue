<template>
  <div ref="box" class="flex justify-center overflow-hidden bg-muted/40" :style="{ height: `${height}px` }">
    <div :style="{ width: `${frameWidth * scale}px`, height: `${height}px` }" class="shrink-0">
      <!-- Sandboxed: nothing in the email can run here, as in an inbox. -->
      <iframe
        :srcdoc="html"
        sandbox=""
        title="Email preview"
        class="block origin-top-left border-0 bg-white"
        :style="{ width: `${frameWidth}px`, height: `${height / scale}px`, transform: `scale(${scale})` }"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * The email rendered at a real screen width (so the layout's mobile styles
 * apply only in mobile mode), then scaled down to fit when the space is
 * narrower - as a desktop inbox looks, only smaller.
 */
const props = defineProps<{
  html: string;
  mode: 'desktop' | 'mobile';
  /** Visible height, in pixels. */
  height: number;
}>();

// Desktop: wider than the 600px email, so its margins show as in an inbox.
const WIDTHS = { desktop: 720, mobile: 375 } as const;

const box = ref<HTMLElement | null>(null);
const available = ref(0);
const frameWidth = computed(() => WIDTHS[props.mode]);
const scale = computed(() => (available.value ? Math.min(1, available.value / frameWidth.value) : 1));

let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry) available.value = entry.contentRect.width;
  });
  if (box.value) observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>
