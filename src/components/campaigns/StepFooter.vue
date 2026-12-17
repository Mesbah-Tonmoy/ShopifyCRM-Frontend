<template>
  <div class="mt-8 flex flex-wrap items-center gap-2 border-t pt-6">
    <Button variant="outline" :disabled="busy" @click="emit('save')">
      <Spinner v-if="saving" />
      Save draft
    </Button>
    <span class="flex-1" />
    <Button @click="emit('next')">
      {{ nextLabel }}
      <ArrowRight />
    </Button>
  </div>
</template>

<script setup lang="ts">
import { ArrowRight } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

/** Save draft on the left, the next step on the right: the foot of every step but the last. */
defineProps<{ busy: boolean; saving: boolean; nextLabel: string }>();
const emit = defineEmits<{ save: []; next: [] }>();
</script>
