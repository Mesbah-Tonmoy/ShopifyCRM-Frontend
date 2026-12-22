<template>
  <div class="flex flex-col gap-3">
    <div v-if="hasCampaign && !design.loaded && !design.failed" class="flex justify-center rounded-xl border border-dashed py-16">
      <Spinner class="size-5 text-muted-foreground" />
    </div>

    <AppAlert v-else-if="design.failed" tone="danger" title="Could not load the design">
      <Button variant="outline" size="sm" class="mt-2 text-foreground" @click="design.refresh()"><RotateCcw />Try again</Button>
    </AppAlert>

    <div v-else-if="design.current" class="rounded-xl border">
      <div class="flex flex-wrap items-center gap-4 px-4 py-4">
        <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><CodeXml class="size-4" /></span>
        <div class="min-w-0 flex-[1_1_10rem]">
          <p class="flex items-center gap-2 font-medium">Version {{ design.current.number }} <StatusBadge tone="neutral">{{ design.current.source === 'ai' ? 'AI' : 'You' }}</StatusBadge></p>
          <p class="break-words text-muted-foreground">{{ design.current.note }}</p>
        </div>
        <Button @click="editor.show()">Open code editor</Button>
      </div>

      <div v-if="design.active" class="flex items-center gap-3 border-t px-4 py-3 text-muted-foreground">
        <Spinner />
        <span>{{ phase }}. You can keep working on this page, or leave it.</span>
      </div>

      <ul class="flex flex-col gap-2 border-t px-4 py-3" aria-label="Footer in the code">
        <li v-for="part in parts" :key="part.label" class="flex items-start gap-3">
          <component :is="part.look.icon" :class="cn('mt-0.5 size-4 shrink-0', part.look.class)" aria-hidden="true" />
          <span class="min-w-0 flex-1">{{ part.label }}<span class="text-muted-foreground">: {{ part.text }}</span></span>
        </li>
      </ul>

      <div v-if="editor.problem" class="flex flex-wrap items-center gap-3 border-t px-4 py-3">
        <p class="min-w-0 flex-[1_1_12rem] text-muted-foreground">{{ editor.problem.why }}</p>
        <Button v-if="editor.canFix" variant="outline" size="sm" @click="editor.fix()">{{ editor.problem.button }}</Button>
      </div>
    </div>

    <Empty v-else class="rounded-xl border border-dashed py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Spinner v-if="design.active" /><CodeXml v-else /></EmptyMedia>
        <EmptyTitle>{{ design.active ? phase : 'No design yet' }}</EmptyTitle>
        <EmptyDescription>
          {{ design.active
            ? 'This can take a few minutes. You can keep working on this page, or leave it.'
            : 'Write or paste the HTML yourself, or describe the email and let AI write it. You can switch between the two at any time.' }}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent class="flex-row flex-wrap justify-center gap-2">
        <Button v-if="design.active" variant="outline" @click="editor.show('ai')"><CodeXml />Open code editor</Button>
        <template v-else>
          <Button @click="editor.show('code')"><CodeXml />Open code editor</Button>
          <Button variant="outline" @click="editor.show('ai')"><Sparkles />Start with AI prompt</Button>
        </template>
      </EmptyContent>
    </Empty>

    <AppAlert v-if="!design.active && latest?.status === 'failed'" tone="danger" title="The last AI request did not finish">
      <p>Your prompt is kept, and the design has not changed.</p>
      <Button variant="outline" size="sm" class="mt-3 text-foreground" @click="editor.show('ai')">Open AI prompt</Button>
    </AppAlert>

    <FieldDescription>The email is sent exactly as the code has it. No footer is added, so put your own in the code.</FieldDescription>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CodeXml, RotateCcw, Sparkles } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { FieldDescription } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import AppAlert from '@/components/common/AppAlert.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import type { CodeEditor } from '@/composables/useCodeEditor';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { CHECK_LOOK } from './spamCheck';

/** Under the "Code editor" tab: where the design stands, and the way into the window. */
const props = defineProps<{
  editor: CodeEditor;
  design: EmailDesign;
  /** False for a new campaign that was not saved yet. */
  hasCampaign: boolean;
}>();

const phase = computed(() => (props.design.active?.status === 'queued' ? 'The AI is about to start' : 'The AI is writing the email'));
const latest = computed(() => props.design.state.runs[props.design.state.runs.length - 1]);

const parts = computed(() => {
  const { link, address } = props.editor.footer;
  return [
    { label: 'Unsubscribe link', look: CHECK_LOOK[link ? 'ok' : 'bad'], text: link ? 'in the code' : 'not in the code' },
    { label: 'Postal address', look: CHECK_LOOK[address === 'ok' ? 'ok' : 'warn'], text: { ok: 'in the code', unset: 'no address saved yet', none: 'not found in the code' }[address] },
  ];
});
</script>
