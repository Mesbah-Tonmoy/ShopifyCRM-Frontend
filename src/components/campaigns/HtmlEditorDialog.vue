<template>
  <Dialog :open="open" @update:open="(value) => (value ? (open = true) : close())">
    <DialogContent class="flex h-[calc(100dvh-2rem)] flex-col gap-4 p-4 sm:max-w-[min(1500px,calc(100vw-2rem))] sm:p-6" @interact-outside.prevent>
      <DialogHeader class="sr-only">
        <DialogTitle>Edit HTML</DialogTitle>
        <DialogDescription>The HTML of the email, with a live preview.</DialogDescription>
      </DialogHeader>
      <HtmlEditor ref="editor" :design="design" :html="design.state.html ?? ''" :next-version="nextVersion" :saving="design.working" :content="content" :audience="audience" @save="save" @cancel="close" />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { EmailDesign } from '@/composables/useEmailDesign';
import type { CampaignAudience } from '@/services/campaignService';
import { confirmDialog } from '@/utils/confirm';
import { toast } from '@/utils/toast';
import HtmlEditor from './HtmlEditor.vue';
import type { EmailContentForm } from './emailContent';

/** Edit a design's HTML by hand. Saving adds a version. */
const props = defineProps<{ design: EmailDesign; content: EmailContentForm; audience: CampaignAudience }>();
const open = defineModel<boolean>('open', { required: true });

const editor = ref<InstanceType<typeof HtmlEditor> | null>(null);
const nextVersion = computed(() => (props.design.state.versions[0]?.number ?? 0) + 1);

const save = async (html: string) => {
  if (await props.design.save(html)) {
    open.value = false;
    toast.success(`Saved as version ${props.design.current?.number}`);
  }
};

const close = async () => {
  if (editor.value?.changed) {
    const { confirmed } = await confirmDialog({
      title: 'Discard your HTML changes?',
      description: 'The version you started from stays as it is.',
      confirmText: 'Discard',
      cancelText: 'Go back',
      destructive: true,
    });
    if (!confirmed) return;
  }
  open.value = false;
};
</script>
