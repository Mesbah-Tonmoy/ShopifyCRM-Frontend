<template>
  <StatusBadge :tone="meta?.tone ?? 'neutral'" :class="props.class">{{ label ?? meta?.label ?? category }}</StatusBadge>
</template>

<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import { categoryMeta } from '@/components/updates/announcementMeta';

/** The category pill on a CRM Update, in the bell, the list and the editor. */
const props = defineProps<{
  category: string;
  label?: string;
  class?: HTMLAttributes['class'];
}>();

const meta = computed(() => categoryMeta(props.category));
</script>
