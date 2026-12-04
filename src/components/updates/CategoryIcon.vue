<template>
  <component :is="categoryMeta(category)?.icon ?? Sparkles" aria-hidden="true" />
</template>

<script setup lang="ts">
import { Sparkles } from '@lucide/vue';
import { categoryMeta } from '@/components/updates/announcementMeta';

defineProps<{ category: string }>();
</script>
