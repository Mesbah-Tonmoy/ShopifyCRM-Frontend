<template>
  <aside class="flex min-w-0 flex-[1_1_22rem] flex-col gap-4 lg:sticky lg:top-0">
    <EmailPreviewFrame
      :html="html"
      :subject="subject"
      :sample-label="sampleLabel"
      :loading="loading || (showsDesign && !!design.active)"
      :clickable-images="canReplace"
      @image="(index) => editor.replaceImage(index, async () => picker?.pick())"
      @countdown="(id) => editor.editCountdown(countdown, id)"
    />
    <p v-if="hint" class="text-sm text-muted-foreground">{{ hint }}</p>
    <MediaPickerDialog ref="picker" />
    <CountdownDialog ref="countdown" />
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CodeEditor } from '@/composables/useCodeEditor';
import type { EmailDesign } from '@/composables/useEmailDesign';
import CountdownDialog from './CountdownDialog.vue';
import EmailPreviewFrame from './EmailPreviewFrame.vue';
import MediaPickerDialog from './MediaPickerDialog.vue';
import { replaceHint, type EmailContentForm } from './emailContent';

/** Next to the content fields: the preview, in which the images and the countdown of a design can be changed. */
const props = defineProps<{
  design: EmailDesign;
  editor: CodeEditor;
  content: EmailContentForm;
  /** The rendered email, from useEmailPreview. */
  html: string;
  subject?: string | null;
  sampleLabel?: string | null;
  loading?: boolean;
}>();

const picker = ref<InstanceType<typeof MediaPickerDialog> | null>(null);
const countdown = ref<InstanceType<typeof CountdownDialog> | null>(null);
const showsDesign = computed(() => props.content.content_mode === 'template');
const canReplace = computed(() => showsDesign.value && !!props.design.current && !props.editor.busy);
const hint = computed(() => (canReplace.value ? replaceHint(props.content.template_html) : ''));
</script>
