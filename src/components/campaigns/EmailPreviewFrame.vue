<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <h2 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{{ title }}</h2>
      <Spinner v-if="loading" class="size-3.5 text-muted-foreground" />
      <div class="ml-auto flex items-center gap-2">
        <PreviewWidthToggle v-model="width" />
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
      <ScaledEmailFrame :html="html || placeholder" :mode="width" :height="576" :clickable-images="clickableImages" @image="(index) => emit('image', index)" @countdown="(id) => emit('countdown', id)" />
    </div>

    <EmailPreviewDialog v-model:open="expanded" v-model:width="width" :html="html || placeholder" :subject="subject" :note="sampleLabel" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Maximize2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import EmailPreviewDialog from './EmailPreviewDialog.vue';
import PreviewWidthToggle from './PreviewWidthToggle.vue';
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
    clickableImages?: boolean;
  }>(),
  { subject: null, sampleLabel: null, loading: false, title: 'Preview', clickableImages: false },
);
const emit = defineEmits<{ image: [index: number]; countdown: [id: string] }>();

const width = ref<'desktop' | 'mobile'>('desktop');
const expanded = ref(false);

const placeholder =
  '<p style="font-family:sans-serif;color:#71717a;text-align:center;padding:48px 16px">The preview appears here.</p>';
</script>
