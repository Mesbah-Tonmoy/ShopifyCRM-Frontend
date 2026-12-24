<template>
  <AppAlert v-if="problem" :tone="problem.blocks && !compact ? 'danger' : 'warning'" :title="compact ? undefined : problem.title" :class="compact && '*:[svg]:translate-y-2'">
    <div :class="compact ? 'flex flex-wrap items-center gap-3' : undefined">
      <p :class="compact ? 'mb-0! min-w-0 flex-[1_1_14rem] py-1.5' : undefined">{{ compact ? `${problem.title}. ${problem.why}` : problem.why }}</p>
      <div :class="cn('flex flex-wrap gap-2 text-foreground', !compact && 'mt-3')">
        <Button v-if="editor.canFix" variant="outline" size="sm" @click="editor.fix()">{{ problem.button }}</Button>
        <Button v-if="!compact" variant="ghost" size="sm" @click="emit('open')">Open code editor</Button>
      </div>
    </div>
  </AppAlert>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import AppAlert from '@/components/common/AppAlert.vue';
import type { CodeEditor } from '@/composables/useCodeEditor';

/** What the footer in the code is missing, with the button that puts it in. `compact`: on one line, in the code editor. */
const props = defineProps<{ editor: CodeEditor; compact?: boolean }>();
const emit = defineEmits<{ open: [] }>();

const problem = computed(() => props.editor.problem);
</script>
