<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <h2 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{{ title }}</h2>
      <Spinner v-if="loading" class="size-3.5 text-muted-foreground" />
      <ToggleGroup
        :model-value="width"
        type="single"
        variant="outline"
        size="sm"
        class="ml-auto"
        aria-label="Preview width"
        @update:model-value="(value) => value && (width = value as 'desktop' | 'mobile')"
      >
        <ToggleGroupItem value="desktop" aria-label="Desktop width" title="Desktop width"><Monitor /></ToggleGroupItem>
        <ToggleGroupItem value="mobile" aria-label="Mobile width" title="Mobile width"><Smartphone /></ToggleGroupItem>
      </ToggleGroup>
    </div>

    <div class="overflow-hidden rounded-xl border bg-card">
      <div class="flex flex-col gap-0.5 border-b px-4 py-3 text-sm">
        <span class="truncate font-semibold">{{ subject || 'No subject yet' }}</span>
        <span v-if="sampleLabel" class="truncate text-xs text-muted-foreground">{{ sampleLabel }}</span>
      </div>
      <div class="flex justify-center bg-muted/40">
        <!-- Sandboxed: nothing in the email can run here, as in an inbox. -->
        <iframe
          :srcdoc="html || placeholder"
          sandbox=""
          title="Email preview"
          :class="cn('block h-[36rem] border-0 bg-white transition-[width] duration-300', width === 'mobile' ? 'w-[375px] max-w-full' : 'w-full')"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Monitor, Smartphone } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/**
 * An email exactly as a recipient gets it (server-rendered: layout, inlined
 * CSS, footer), in a sandboxed frame with a desktop / mobile width toggle.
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

const width = ref<'desktop' | 'mobile'>('desktop');

const placeholder =
  '<p style="font-family:sans-serif;color:#71717a;text-align:center;padding:48px 16px">The preview appears here.</p>';
</script>
