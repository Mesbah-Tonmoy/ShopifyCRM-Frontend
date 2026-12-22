<template>
  <li class="flex items-start gap-3 px-4 py-3">
    <component :is="look.icon" :class="cn('mt-0.5 size-4.5 shrink-0', look.class)" aria-hidden="true" />
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-3">
      <div class="min-w-0 flex-[1_1_12rem]">
        <span class="font-medium">{{ label }}</span>
        <span class="sr-only">: {{ look.label }}</span>
        <span class="block break-words text-muted-foreground">{{ result?.text ?? (waiting ? 'Waiting' : 'Not checked') }}</span>
      </div>
      <Button v-if="guide" variant="outline" size="sm" :aria-expanded="open" :aria-label="`${open ? 'Hide steps' : 'How to fix'}: ${label}`" @click="open = !open">
        {{ open ? 'Hide steps' : 'How to fix' }}
        <ChevronDown :class="cn('transition-transform', open && 'rotate-180')" />
      </Button>

      <div v-if="guide && open" class="flex w-full flex-col gap-4 rounded-xl bg-muted/50 px-4 py-4">
        <p>{{ guide.why }}</p>

        <ul v-if="guide.parts.length" class="divide-y rounded-lg border bg-popover">
          <li v-for="part in guide.parts" :key="part.value + part.name" class="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-3 py-2.5">
            <span class="min-w-9 max-w-full font-semibold break-all tabular-nums">{{ part.value }}</span>
            <span class="min-w-0 flex-[1_1_10rem] break-words">{{ part.name }}</span>
            <span class="min-w-0 flex-[1.4_1_13rem] break-words text-muted-foreground">{{ part.advice }}</span>
          </li>
        </ul>

        <ol class="flex flex-col gap-2.5">
          <li v-for="(text, index) in guide.steps" :key="index" class="flex gap-3">
            <span class="flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-semibold tabular-nums">{{ index + 1 }}</span>
            <span class="min-w-0 flex-1 break-words">{{ text }}</span>
          </li>
        </ol>

        <div v-for="record in guide.records" :key="record.type + record.name" class="flex flex-wrap items-center gap-3 rounded-lg border bg-popover px-3 py-2.5">
          <div class="min-w-0 flex-[1_1_14rem]">
            <span class="block text-xs break-all text-muted-foreground">{{ record.type }} record, name: {{ record.name }}</span>
            <code class="mt-1 block text-xs leading-5 break-all">{{ record.value }}</code>
          </div>
          <Button variant="outline" size="sm" @click="copyText(record.value, 'Value')"><Copy />Copy value</Button>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <span class="mr-auto text-xs text-muted-foreground">Who can do this: {{ who }}</span>
          <Button v-if="action?.type === 'link'" as="a" variant="outline" size="sm" :href="action.value" target="_blank" rel="noopener noreferrer">{{ action.label }}<ExternalLink /></Button>
          <Button v-else-if="action" size="sm" @click="emit('act', action)">{{ actionLabel }}</Button>
        </div>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, Copy, ExternalLink } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { CheckAction, CheckResult } from '@/services/campaignService';
import { copyText } from '@/utils/clipboard';
import { CHECK_LOOK } from './spamCheck';

/** One finding. What needs fixing shows its steps at once; the rest on request. */
const props = defineProps<{
  label: string;
  result: CheckResult | null;
  /** The check is still running: steps would jump about. */
  waiting: boolean;
  /** The email is from the code editor, and the AI can be asked. */
  askAi: boolean;
  canSend: boolean;
}>();
const emit = defineEmits<{ act: [action: CheckAction] }>();

const look = computed(() => CHECK_LOOK[props.result?.status ?? 'wait']);
const guide = computed(() => (props.waiting ? null : (props.result?.guide ?? null)));

const opened = ref<boolean | null>(null);
const open = computed({
  get: () => opened.value ?? props.result?.status === 'bad',
  set: (value) => (opened.value = value),
});

const isLocked = computed(() => guide.value?.action?.type === 'postal_address' && !props.canSend);
const who = computed(() => (isLocked.value ? 'Someone with permission to send campaigns' : guide.value?.who));
const action = computed(() => (isLocked.value ? null : (guide.value?.action ?? null)));
const actionLabel = computed(() => {
  switch (action.value?.type) {
    case 'postal_address': return 'Add address';
    case 'footer': return 'Add it to the code';
    case 'reply_to': return `Use ${action.value.value}`;
    case 'subject': return props.askAi ? 'Ask AI to fix it' : 'Edit the subject';
    default: return props.askAi ? 'Ask AI to fix it' : 'Open the editor';
  }
});
</script>
