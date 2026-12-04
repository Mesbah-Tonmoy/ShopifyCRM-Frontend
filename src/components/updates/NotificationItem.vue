<template>
  <span class="flex min-w-0 flex-1 items-start gap-3">
    <span :class="['mt-1.5 size-2 shrink-0 rounded-full', unread ? 'bg-primary' : 'bg-transparent']" aria-hidden="true" />
    <span class="flex min-w-0 flex-1 flex-col gap-1">
      <span class="flex items-center gap-2">
        <CategoryBadge :category="category" :label="categoryLabel" />
        <StatusBadge v-if="test">Test</StatusBadge>
        <span class="ml-auto shrink-0 text-xs text-muted-foreground">{{ time }}</span>
      </span>
      <span :class="['text-sm leading-snug text-foreground', unread ? 'font-semibold' : 'font-medium']">
        <span v-if="unread" class="sr-only">Unread: </span>{{ title }}
      </span>
      <span class="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{{ summary }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import StatusBadge from '@/components/common/StatusBadge.vue';
import CategoryBadge from '@/components/updates/CategoryBadge.vue';

/** One CRM Update as it appears in the bell (also the editor's preview of it). */
defineProps<{
  category: string;
  categoryLabel?: string;
  title: string;
  summary: string;
  time: string;
  unread?: boolean;
  test?: boolean;
}>();
</script>
