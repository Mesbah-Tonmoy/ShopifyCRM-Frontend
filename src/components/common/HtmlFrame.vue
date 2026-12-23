<template>
  <iframe
    ref="frame"
    :srcdoc="page"
    sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    :title="title"
    class="block w-full border-0 bg-white"
    :style="{ height: `${height}px` }"
    @load="onLoad"
  />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';

/**
 * HTML with a layout and styles of its own, as tall as it needs to be. In a
 * frame, so its styles stay out of the page around it; sandboxed, so nothing
 * in it can run. This page may look inside, to measure it and follow links.
 */
const props = defineProps<{ html: string; title: string }>();
/** A link was clicked. Unless prevented, it opens in a new tab. */
const emit = defineEmits<{ link: [event: MouseEvent] }>();

const page = computed(
  () => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html { color-scheme: light } body { margin: 0; font-family: Arial, Helvetica, sans-serif; overflow-wrap: break-word } img { max-width: 100% }</style></head><body>${props.html}</body></html>`,
);

const frame = ref<HTMLIFrameElement | null>(null);
const height = ref(120);
let observer: ResizeObserver | undefined;

const onLoad = () => {
  const inside = frame.value?.contentDocument;
  if (!inside) return;

  // Never inside the frame, whatever the code says.
  inside.querySelectorAll('a').forEach((link) => (link.target = '_blank'));
  inside.addEventListener('click', (event) => {
    if ((event.target as Element | null)?.closest('a')) emit('link', event);
  });

  observer?.disconnect();
  const root = inside.documentElement;
  // A limit, for code that is always a little taller than its frame (100vh).
  observer = new ResizeObserver(() => (height.value = Math.min(20_000, Math.ceil(root.getBoundingClientRect().height))));
  observer.observe(root);
};
onBeforeUnmount(() => observer?.disconnect());
</script>
