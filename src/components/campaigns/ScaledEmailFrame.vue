<template>
  <div ref="box" class="flex justify-center overflow-hidden bg-muted/40" :style="{ height: `${height}px` }">
    <div :style="{ width: `${frameWidth * scale}px`, height: `${height}px` }" class="shrink-0">
      <!--
        Sandboxed: nothing in the email can run here, as in an inbox. With
        clickable images this page may look inside, still without any script.
      -->
      <iframe
        :srcdoc="html"
        :sandbox="clickableImages ? 'allow-same-origin' : ''"
        title="Email preview"
        class="block origin-top-left border-0 bg-white"
        @load="onLoad"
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
  /** Emit `image` with its position in the email when one is clicked, or `countdown` with its id. */
  clickableImages?: boolean;
}>();
const emit = defineEmits<{ image: [index: number]; countdown: [id: string] }>();

// Desktop: wider than the 600px email, so its margins show as in an inbox.
const WIDTHS = { desktop: 720, mobile: 375 } as const;

const box = ref<HTMLElement | null>(null);
const available = ref(0);
const frameWidth = computed(() => WIDTHS[props.mode]);
const scale = computed(() => (available.value ? Math.min(1, available.value / frameWidth.value) : 1));

const onLoad = (event: Event) => {
  const page = props.clickableImages ? (event.target as HTMLIFrameElement).contentDocument : null;
  if (!page) return;
  const style = page.createElement('style');
  style.textContent = 'img { cursor: pointer } img:hover { outline: 2px solid #2563eb; outline-offset: -2px }';
  page.head.append(style);
  page.addEventListener('click', (click) => {
    // Links would open inside the frame.
    click.preventDefault();
    const image = (click.target as Element | null)?.closest('img');
    if (image?.dataset.countdown) emit('countdown', image.dataset.countdown);
    else if (image) emit('image', Array.from(page.images).filter((other) => !other.dataset.countdown).indexOf(image));
  });
};

let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry) available.value = entry.contentRect.width;
  });
  if (box.value) observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>
