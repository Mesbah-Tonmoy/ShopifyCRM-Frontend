<template>
  <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      :aria-pressed="item.id === selected"
      class="group flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
      @click="emit('select', item)"
      @dblclick="emit('open', item)"
    >
      <span class="block aspect-[3/2] w-full overflow-hidden bg-muted">
        <img :src="item.url" :alt="item.alt ?? ''" loading="lazy" class="size-full object-cover" />
      </span>
      <span class="flex min-w-0 flex-col gap-1 px-3 py-3">
        <span class="truncate text-sm font-medium" :title="item.filename">{{ item.filename }}</span>
        <span class="truncate text-xs text-muted-foreground">
          {{ item.width }} × {{ item.height }}, {{ item.used_in.length ? `in ${plural(item.used_in.length, 'campaign')}` : 'not used' }}
        </span>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { MediaItem } from '@/services/campaignService';
import { plural } from './campaignMeta';

/** Library images as tiles, one of which can be selected. */
defineProps<{ items: MediaItem[]; selected: number | null }>();
const emit = defineEmits<{ select: [item: MediaItem]; open: [item: MediaItem] }>();
</script>
