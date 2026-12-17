<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[95vh] flex-col gap-4 p-6 sm:max-w-[min(1100px,calc(100vw-4rem))]">
      <DialogHeader class="flex-row items-start gap-3 pr-8">
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <DialogTitle class="truncate">{{ subject || 'No subject yet' }}</DialogTitle>
          <DialogDescription v-if="note" class="truncate">{{ note }}</DialogDescription>
        </div>
        <PreviewWidthToggle v-model="width" />
      </DialogHeader>
      <div class="overflow-hidden rounded-xl border">
        <div v-if="loading" class="flex items-center justify-center" :style="{ height: `${height}px` }"><Spinner class="size-6" /></div>
        <ScaledEmailFrame v-else :html="html" :mode="width" :height="height" />
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import PreviewWidthToggle from './PreviewWidthToggle.vue';
import ScaledEmailFrame from './ScaledEmailFrame.vue';

/** An email in a large dialog, at desktop or mobile width. */
withDefaults(defineProps<{ html: string; subject?: string | null; note?: string | null; loading?: boolean }>(), {
  subject: null,
  note: null,
  loading: false,
});
const open = defineModel<boolean>('open', { required: true });
const width = defineModel<'desktop' | 'mobile'>('width', { default: 'desktop' });

// Most of the window, less the dialog's header and padding.
const height = Math.max(420, Math.round(window.innerHeight * 0.95) - 140);
</script>
