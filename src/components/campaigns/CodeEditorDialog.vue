<template>
  <Dialog :open="editor.isOpen" @update:open="(value) => (value ? editor.show() : close())">
    <DialogContent
      class="flex h-[calc(100dvh-2rem)] flex-col gap-4 p-4 sm:max-w-[min(1500px,calc(100vw-2rem))] sm:p-6"
      @interact-outside.prevent
      @open-auto-focus="onOpen"
    >
      <DialogHeader class="sr-only">
        <DialogTitle>Code editor</DialogTitle>
        <DialogDescription>Write the HTML of the email, or let the AI write it, with a live preview.</DialogDescription>
      </DialogHeader>
      <CodeEditorWindow :editor="editor" :design="design" :content="content" :audience="audience" :ai-available="aiAvailable" :has-campaign="hasCampaign" @close="close" />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { CodeEditor } from '@/composables/useCodeEditor';
import type { EmailDesign } from '@/composables/useEmailDesign';
import type { CampaignAudience } from '@/services/campaignService';
import { confirmDialog } from '@/utils/confirm';
import CodeEditorWindow from './CodeEditorWindow.vue';
import type { EmailContentForm } from './emailContent';

/**
 * The code editor, over the page. Put it outside the page's tabs: it is also
 * opened from the Review step and the spam check.
 */
const props = defineProps<{
  editor: CodeEditor;
  design: EmailDesign;
  /** The page's reactive form, changed in place. */
  content: EmailContentForm;
  audience: CampaignAudience;
  /** Undefined until it is known. */
  aiAvailable?: boolean;
  /** False for a new campaign that was not saved yet. */
  hasCampaign: boolean;
}>();

/** On the AI prompt, writing is what comes next. */
const onOpen = (event: Event) => {
  const prompt = props.editor.tab === 'ai' ? (event.target as HTMLElement).querySelector('textarea') : null;
  if (!prompt) return;
  event.preventDefault();
  prompt.focus();
};

const close = async () => {
  const { editor, design } = props;
  // Emptied for a new design that is being made: nothing is lost.
  if (!editor.dirty || (editor.blank && editor.busy)) return editor.hide();

  const stays = design.current ? `version ${design.current.number} stays as it is` : 'the design is empty again';
  if (editor.blank || editor.busy) {
    const { confirmed } = await confirmDialog({
      title: 'Discard your code changes?',
      description: `${stays[0]!.toUpperCase()}${stays.slice(1)}.`,
      confirmText: 'Discard',
      cancelText: 'Go back',
      destructive: true,
    });
    if (confirmed) editor.hide();
    return;
  }

  const { confirmed, alt } = await confirmDialog({
    title: 'Save your code changes?',
    description: `If you discard them, ${stays}.`,
    confirmText: `Save as version ${editor.nextVersion}`,
    altText: 'Discard',
    cancelText: 'Go back',
  });
  if (confirmed) await editor.save();
  else if (alt) editor.hide();
};
</script>
