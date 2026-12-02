<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { copyText } from '@/utils/clipboard';

/**
 * A value someone copies into another app's config (a URL, a key, a client
 * ID), in monospace with a Copy link beside it. `wrap` shows all of a long
 * value instead of truncating it.
 */
withDefaults(
  defineProps<{
    value: string;
    /** Names it in the "copied" toast. */
    what: string;
    wrap?: boolean;
  }>(),
  { wrap: false },
);
</script>

<template>
  <div class="flex items-center gap-2">
    <code
      :class="[
        'flex-1 rounded-lg bg-muted px-2 py-1.5 font-mono text-xs text-foreground',
        wrap ? 'break-all' : 'truncate',
      ]"
    >{{ value }}</code>
    <Button variant="link" size="xs" class="h-auto p-0" @click="copyText(value, what)">Copy</Button>
  </div>
</template>
