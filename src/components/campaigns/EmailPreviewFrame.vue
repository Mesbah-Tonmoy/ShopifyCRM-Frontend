<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <h2 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{{ title }}</h2>
      <Spinner v-if="loading" class="size-3.5 text-muted-foreground" />
      <div class="ml-auto flex items-center gap-2">
        <WidthToggle v-model="width" />
        <Button variant="outline" size="icon-sm" title="Expand preview" aria-label="Expand preview" @click="expanded = true">
          <Maximize2 />
        </Button>
      </div>
    </div>

    <div class="overflow-hidden rounded-xl border bg-card">
      <div class="flex flex-col gap-0.5 border-b px-4 py-3 text-sm">
        <span class="truncate font-semibold">{{ subject || 'No subject yet' }}</span>
        <span v-if="sampleLabel" class="truncate text-xs text-muted-foreground">{{ sampleLabel }}</span>
      </div>
      <ScaledEmailFrame :html="html || placeholder" :mode="width" :height="576" />
    </div>

    <Dialog v-model:open="expanded">
      <DialogContent class="flex max-h-[95vh] flex-col gap-4 p-6 sm:max-w-[min(1100px,calc(100vw-4rem))]">
        <DialogHeader class="flex-row items-start gap-3 pr-8">
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <DialogTitle class="truncate">{{ subject || 'No subject yet' }}</DialogTitle>
            <DialogDescription v-if="sampleLabel" class="truncate">{{ sampleLabel }}</DialogDescription>
          </div>
          <WidthToggle v-model="width" />
        </DialogHeader>
        <div class="overflow-hidden rounded-xl border">
          <ScaledEmailFrame :html="html || placeholder" :mode="width" :height="expandedHeight" />
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { defineComponent, h, ref } from 'vue';
import { Maximize2, Monitor, Smartphone } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import ScaledEmailFrame from './ScaledEmailFrame.vue';

/**
 * An email exactly as a recipient gets it (server-rendered: layout, inlined
 * CSS, footer), in a sandboxed frame with a desktop / mobile toggle and an
 * expanded view.
 */
withDefaults(
  defineProps<{
    html: string;
    subject?: string | null;
    /** e.g. "As Acme Store (owner@acme.com)" */
    sampleLabel?: string | null;
    loading?: boolean;
    title?: string;
  }>(),
  { subject: null, sampleLabel: null, loading: false, title: 'Preview' },
);

type Width = 'desktop' | 'mobile';

const width = ref<Width>('desktop');
const expanded = ref(false);
// Most of the window, less the dialog's header and padding.
const expandedHeight = Math.max(420, Math.round(window.innerHeight * 0.95) - 140);

/** The desktop / mobile switch, shown in the panel and in the expanded view. */
const WidthToggle = defineComponent({
  props: { modelValue: { type: String as () => Width, required: true } },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h(
        ToggleGroup,
        {
          modelValue: props.modelValue,
          type: 'single',
          variant: 'outline',
          size: 'sm',
          'aria-label': 'Preview width',
          'onUpdate:modelValue': (value: unknown) => value && emit('update:modelValue', value as Width),
        },
        () => [
          h(ToggleGroupItem, { value: 'desktop', 'aria-label': 'Desktop width', title: 'Desktop width' }, () => h(Monitor)),
          h(ToggleGroupItem, { value: 'mobile', 'aria-label': 'Mobile width', title: 'Mobile width' }, () => h(Smartphone)),
        ],
      );
  },
});

const placeholder =
  '<p style="font-family:sans-serif;color:#71717a;text-align:center;padding:48px 16px">The preview appears here.</p>';
</script>
