<template>
  <div class="flex flex-wrap items-center gap-3 pr-10">
    <h2 class="font-heading text-base font-medium max-sm:hidden">Code editor</h2>
    <Tabs v-model="view">
      <TabsList aria-label="Ways to work on the design">
        <TabsTrigger value="code"><CodeXml />Code</TabsTrigger>
        <TabsTrigger value="ai"><Sparkles />AI prompt</TabsTrigger>
        <TabsTrigger v-if="!isWide" value="preview">Preview</TabsTrigger>
      </TabsList>
    </Tabs>
    <span class="flex-1 max-sm:hidden" />
    <StatusBadge v-if="editor.unsaved" tone="warning">Not saved</StatusBadge>
    <VersionMenu v-if="design.state.versions.length" :design="design" :disabled="editor.busy" @use="editor.use" />
  </div>

  <div class="flex min-h-0 flex-1 gap-4">
    <!-- Kept while the AI prompt is shown, with its cursor and undo. -->
    <div v-show="view === 'code'" class="flex min-h-0 min-w-0 flex-col gap-3" :style="{ flex: `${left} 1 0%` }">
      <div class="flex flex-wrap items-center gap-2">
        <VariablePicker label="Variable" outlined with-address :disabled="editor.busy" @pick="insert" />
        <Button variant="outline" size="sm" :disabled="editor.busy" @click="addImage"><ImagePlus />Image</Button>
        <Button variant="outline" size="sm" :disabled="editor.busy" @click="editor.editCountdown(countdown)"><Timer />Countdown</Button>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="outline" size="sm" :disabled="editor.busy"><PanelBottom />Footer</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" class="w-72 max-w-[80vw]">
            <DropdownMenuItem v-for="item in footerItems" :key="item.label" class="flex-col items-start gap-0" @select="item.add">
              <span class="font-medium">{{ item.label }}</span>
              <span class="text-xs break-words text-muted-foreground">{{ item.hint }}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div v-if="design.active" class="flex items-center gap-3 rounded-xl border bg-muted/50 px-4 py-2.5" role="status">
        <Spinner />
        <span class="min-w-0 flex-1">The AI is working on this code. You can edit it again when it is done.</span>
        <Button variant="outline" size="sm" :disabled="design.working" @click="design.stop()"><Square />Stop</Button>
      </div>

      <div class="relative min-h-0 flex-1">
        <HtmlCodeEditor ref="code" label="HTML of the email" :model-value="editor.text" :marks="editor.marks" :readonly="editor.busy" :pasted="pasted" @update:model-value="editor.type" @focus="touched = true" />
        <div v-if="editor.blank && !editor.busy" class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
          <p class="text-base font-medium">Paste or write your HTML here</p>
          <p class="max-w-sm text-muted-foreground">Or begin with one of these and change it as you like.</p>
          <div class="mt-3 flex flex-wrap justify-center gap-2">
            <Button variant="outline" class="pointer-events-auto" @click="editor.change(basicLayout(), 'Basic layout')">Basic layout with a footer</Button>
            <Button variant="outline" class="pointer-events-auto" @click="view = 'ai'"><Sparkles />Describe it to AI</Button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="view === 'ai'" class="flex min-h-0 min-w-0 flex-col gap-3" :style="{ flex: `${left} 1 0%` }">
      <AiPromptPanel :model-value="content" :design="design" :editor="editor" :ai-available="aiAvailable" :has-campaign="hasCampaign" />
    </div>

    <ResizeHandle v-if="isWide" v-model="left" label="Resize the editor and the preview" />

    <div v-if="isWide || view === 'preview'" class="flex min-h-0 min-w-0 flex-col gap-3" :style="{ flex: `${100 - left} 1 0%` }">
      <div class="flex h-8 items-center gap-2">
        <h3 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Live preview</h3>
        <Spinner v-if="loading || design.active" class="size-3.5 text-muted-foreground" />
        <PreviewWidthToggle v-model="width" class="ml-auto" />
      </div>
      <div ref="previewBox" class="min-h-0 flex-1 overflow-hidden rounded-xl border">
        <ScaledEmailFrame
          :html="html || PREVIEW_PLACEHOLDER"
          :mode="width"
          :height="previewHeight"
          :clickable-images="!editor.busy"
          @image="(index) => editor.replaceImage(index, pickImage)"
          @countdown="(id) => editor.editCountdown(countdown, id)"
        />
      </div>
      <p v-if="hint" class="text-muted-foreground max-sm:hidden">{{ hint }}</p>
    </div>
  </div>

  <AppAlert v-if="html && rendered?.removed?.length" tone="warning">
    Removed for safety: {{ rendered.removed.join(', ') }}. Emails can't run scripts or forms, so these are left out when you save.
  </AppAlert>
  <FooterAlert v-if="!editor.busy" :editor="editor" compact />

  <div class="flex flex-wrap items-center gap-2">
    <p class="min-w-0 flex-[1_1_12rem] text-muted-foreground">{{ note }}</p>
    <template v-if="editor.dirty && !editor.busy">
      <Button variant="outline" @click="emit('close')">Close</Button>
      <Button :disabled="editor.blank" @click="editor.save()">Save as version {{ editor.nextVersion }}</Button>
    </template>
    <Button v-else @click="emit('close')">{{ editor.blank && !editor.busy ? 'Close' : 'Done' }}</Button>
  </div>

  <MediaPickerDialog ref="picker" />
  <CountdownDialog ref="countdown" />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue';
import { useElementSize, useLocalStorage, useMediaQuery } from '@vueuse/core';
import { CodeXml, ImagePlus, PanelBottom, Sparkles, Square, Timer } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppAlert from '@/components/common/AppAlert.vue';
import ResizeHandle from '@/components/common/ResizeHandle.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import type { CodeEditor } from '@/composables/useCodeEditor';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { useEmailPreview } from '@/composables/useEmailPreview';
import type { CampaignAudience } from '@/services/campaignService';
import { toast } from '@/utils/toast';
import AiPromptPanel from './AiPromptPanel.vue';
import CountdownDialog from './CountdownDialog.vue';
import FooterAlert from './FooterAlert.vue';
import MediaPickerDialog from './MediaPickerDialog.vue';
import PreviewWidthToggle from './PreviewWidthToggle.vue';
import ScaledEmailFrame from './ScaledEmailFrame.vue';
import VariablePicker from './VariablePicker.vue';
import VersionMenu from './VersionMenu.vue';
import { imageTag } from './designCode';
import { PREVIEW_PLACEHOLDER, replaceHint, type EmailContentForm } from './emailContent';
import { basicLayout, UNSUBSCRIBE_LINK, withOwnLink } from './emailFooter';

/** The inside of CodeEditorDialog: the code or the AI prompt on the left, the email on the right. */
const props = defineProps<{
  editor: CodeEditor;
  design: EmailDesign;
  content: EmailContentForm;
  audience: CampaignAudience;
  aiAvailable?: boolean;
  hasCampaign: boolean;
}>();
const emit = defineEmits<{ close: [] }>();

// The code editor is large; it is loaded the first time it is needed.
const HtmlCodeEditor = defineAsyncComponent(() => import('@/components/common/HtmlCodeEditor.vue'));

/* -- Panes. The preview is always there where it fits, and a tab where it does not -- */
const isWide = useMediaQuery('(min-width: 1024px)');
const previewing = ref(false);
const view = computed<string>({
  get: () => (previewing.value && !isWide.value ? 'preview' : props.editor.tab),
  set: (value) => {
    previewing.value = value === 'preview';
    if (value === 'code' || value === 'ai') props.editor.show(value);
  },
});
/** Share of the left pane, in percent. */
const left = useLocalStorage('code-editor-split', 50);

/* -- Preview -- */
const width = ref<'desktop' | 'mobile'>('desktop');
const previewBox = ref<HTMLElement | null>(null);
const { height: boxHeight } = useElementSize(previewBox);
const previewHeight = computed(() => Math.max(200, Math.round(boxHeight.value)));

const { rendered, html, loading, refresh } = useEmailPreview(() => ({ ...props.content, content_mode: 'template', template_html: props.editor.text, audience: props.audience }));
onMounted(refresh);
watch(() => props.editor.postalAddress, refresh);
const hint = computed(() => (props.editor.busy ? '' : replaceHint(props.editor.text)));

/* -- Code -- */
const code = ref<{ insert: (value: string) => void; reveal: (line: number) => void } | null>(null);
/** The cursor was put somewhere, so that is where things go. */
const touched = ref(false);
const picker = ref<InstanceType<typeof MediaPickerDialog> | null>(null);
const countdown = ref<InstanceType<typeof CountdownDialog> | null>(null);

const pickImage = async () => picker.value?.pick();
const insert = (value: string) => code.value?.insert(value);
const addImage = async () => {
  const item = await pickImage();
  if (item) insert(imageTag(item));
};

/** Code from MailerLite has an unsubscribe link that only works there. */
const pasted = (text: string): string => {
  const own = withOwnLink(text);
  if (own !== text) toast.info('Unsubscribe link changed', { description: "MailerLite's code for it does not work here, so ours was put in its place." });
  return own;
};

/** Show the changed lines, once: when the code is on screen. */
let unseen = false;
const reveal = async () => {
  const first = props.editor.marks[0];
  if (!unseen || first === undefined || view.value !== 'code') return;
  await nextTick();
  if (!code.value) return;
  unseen = false;
  code.value.reveal(first);
};
watch(() => props.editor.marks, () => {
  unseen = true;
  reveal();
});
watch([view, code], reveal);

/* -- Footer -- */
const atCursor = () => touched.value && !props.editor.blank;
const footerItems = computed(() => [
  { label: 'Whole footer', hint: 'Both of the below, at the end of the design', add: () => props.editor.addWholeFooter() },
  { label: 'Unsubscribe link', hint: 'At the cursor, or in the footer', add: () => (atCursor() ? insert(UNSUBSCRIBE_LINK) : props.editor.addFooter(['unsubscribe'])) },
  { label: 'Postal address', hint: props.editor.postalAddress || 'No address is saved yet', add: () => (atCursor() ? insert('{{postal_address}}') : props.editor.addFooter(['address'])) },
]);

const note = computed(() => {
  const { busy, dirty, blank, nextVersion } = props.editor;
  if (props.design.active) return `You can close this window. The AI goes on, and the result is saved as version ${nextVersion}.`;
  if (busy) return 'Saving…';
  if (dirty) return blank ? 'The code is empty now.' : `Your changes are not saved yet. They become version ${nextVersion} when you save or send a prompt.`;
  return props.design.current ? `Version ${props.design.current.number} is saved.` : 'Nothing is saved yet.';
});
</script>
