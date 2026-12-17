<template>
  <div
    :class="cn(
      'overflow-hidden rounded-xl border border-input bg-background transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
      invalid && 'border-destructive ring-3 ring-destructive/20',
    )"
  >
    <div class="flex flex-wrap items-center gap-0.5 border-b bg-muted/50 p-1.5" role="toolbar" aria-label="Formatting">
      <template v-for="(group, groupIndex) in toolbar" :key="groupIndex">
        <Separator v-if="groupIndex > 0" orientation="vertical" class="mx-1 h-5!" />
        <Button
          v-for="tool in group"
          :key="tool.label"
          type="button"
          variant="ghost"
          size="icon-sm"
          :title="tool.label"
          :aria-label="tool.label"
          :aria-pressed="tool.active ? tool.active() : undefined"
          :disabled="!editor || (tool.disabled ? tool.disabled() : false)"
          :class="tool.active?.() ? 'bg-muted text-foreground' : 'text-muted-foreground'"
          @click="tool.run()"
        >
          <Spinner v-if="tool.busy?.()" />
          <component :is="tool.icon" v-else />
        </Button>
      </template>
      <span class="flex-1" />
      <slot name="toolbar-end" />
    </div>

    <EditorContent :editor="editor" class="rich-text-editor" />

    <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="hidden" @change="onImagePicked" />

    <Dialog v-model:open="linkDialogOpen">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{{ linkIsEdit ? 'Edit link' : 'Add link' }}</DialogTitle>
        </DialogHeader>
        <form class="flex flex-col gap-4" @submit.prevent="applyLink">
          <Field>
            <FieldLabel for="rte-link-url">Address</FieldLabel>
            <Input id="rte-link-url" v-model="linkUrl" placeholder="https://… or /installations" autocomplete="off" />
            <FieldDescription>A page in the CRM (starting with /) or a full web address.</FieldDescription>
          </Field>
          <DialogFooter>
            <Button v-if="linkIsEdit" type="button" variant="ghost" class="mr-auto" @click="removeLink">Remove link</Button>
            <Button type="button" variant="outline" @click="linkDialogOpen = false">Cancel</Button>
            <Button type="submit" :disabled="!linkUrl.trim()">Apply</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, type Component } from 'vue';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/utils/toast';
import { errorMessage } from '@/utils/errors';

/**
 * A visual (WYSIWYG) editor: headings, text styles, lists, quotes, links,
 * images. Emits the HTML (what is stored and shown) and the editor's own JSON
 * document (to re-open it without loss).
 *
 * Shared by CRM Updates and email campaigns.
 */
const props = withDefaults(
  defineProps<{
    modelValue: string;
    /** The saved editor document; preferred over the HTML when opening. */
    json?: Record<string, unknown> | null;
    placeholder?: string;
    /** The editing area's accessible name (the field's label). */
    ariaLabel?: string;
    invalid?: boolean;
    /** Uploads an image and resolves to its public URL. Without it, no image button. */
    uploadImage?: (file: File) => Promise<string>;
    /** In place of uploadImage: lets the user choose one. Null when they do not. */
    pickImage?: () => Promise<{ src: string; alt: string } | null>;
  }>(),
  { json: null, placeholder: 'Start writing…', ariaLabel: 'Body', invalid: false, uploadImage: undefined, pickImage: undefined },
);

const emit = defineEmits<{
  'update:modelValue': [html: string];
  'update:json': [json: Record<string, unknown>];
}>();

/** TipTap's empty document serialises to this; treat it as no content. */
const EMPTY = '<p></p>';

const editor = useEditor({
  content: props.json ?? props.modelValue ?? '',
  extensions: [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      codeBlock: false,
      code: false,
      link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
    }),
    Image,
    Placeholder.configure({ placeholder: () => props.placeholder }),
  ],
  editorProps: {
    attributes: { class: 'rich-text min-h-56 px-4 py-3 outline-none', 'aria-label': props.ariaLabel },
  },
  onUpdate: ({ editor: instance }) => {
    const html = instance.getHTML();
    emit('update:modelValue', html === EMPTY ? '' : html);
    emit('update:json', instance.getJSON() as Record<string, unknown>);
  },
});

// The parent replaced the content (loaded a record, reset the form).
watch(
  () => props.modelValue,
  (value) => {
    const instance = editor.value;
    if (!instance) return;
    const current = instance.getHTML();
    if ((value || EMPTY) !== current && !(value === '' && current === EMPTY)) {
      instance.commands.setContent(value ?? '', { emitUpdate: false });
    }
  },
);

/** Insert plain text at the cursor (e.g. a {{variable}} from a picker). */
const insertText = (text: string) => {
  editor.value?.chain().focus().insertContent(text).run();
};

defineExpose({ insertText });

/* -- Links -- */
const linkDialogOpen = ref(false);
const linkUrl = ref('');
const linkIsEdit = ref(false);

const openLinkDialog = () => {
  const href = editor.value?.getAttributes('link').href as string | undefined;
  linkIsEdit.value = !!href;
  linkUrl.value = href ?? '';
  linkDialogOpen.value = true;
};

const applyLink = () => {
  let href = linkUrl.value.trim();
  if (!href) return;
  // A {{variable}} (e.g. {{unsubscribe_url}} in a campaign) is filled in per recipient.
  if (!/^(\/|https?:\/\/|mailto:|\{\{)/i.test(href)) href = `https://${href}`;
  editor.value?.chain().focus().extendMarkRange('link').setLink({ href }).run();
  linkDialogOpen.value = false;
};

const removeLink = () => {
  editor.value?.chain().focus().extendMarkRange('link').unsetLink().run();
  linkDialogOpen.value = false;
};

/* -- Images -- */
const fileInput = ref<HTMLInputElement | null>(null);
const uploading = ref(false);

const addImage = async () => {
  if (!props.pickImage) {
    fileInput.value?.click();
    return;
  }
  const image = await props.pickImage();
  if (image) editor.value?.chain().focus().setImage(image).run();
};

const onImagePicked = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !props.uploadImage) return;

  if (file.size > 2 * 1024 * 1024) {
    toast.error('That image is larger than 2 MB.');
    return;
  }

  uploading.value = true;
  try {
    const src = await props.uploadImage(file);
    editor.value?.chain().focus().setImage({ src, alt: file.name.replace(/\.[^.]+$/, '') }).run();
  } catch (error) {
    toast.error('Could not upload the image', { description: errorMessage(error, 'Please try again.') });
  } finally {
    uploading.value = false;
  }
};

/* -- Toolbar -- */
interface Tool {
  label: string;
  icon: Component;
  run: () => void;
  active?: () => boolean;
  disabled?: () => boolean;
  busy?: () => boolean;
}

const chain = () => editor.value!.chain().focus();
const isActive = (name: string, attrs?: Record<string, unknown>) => () => !!editor.value?.isActive(name, attrs);

const toolbar: Tool[][] = [
  [
    { label: 'Heading', icon: Heading2, run: () => chain().toggleHeading({ level: 2 }).run(), active: isActive('heading', { level: 2 }) },
    { label: 'Subheading', icon: Heading3, run: () => chain().toggleHeading({ level: 3 }).run(), active: isActive('heading', { level: 3 }) },
  ],
  [
    { label: 'Bold', icon: Bold, run: () => chain().toggleBold().run(), active: isActive('bold') },
    { label: 'Italic', icon: Italic, run: () => chain().toggleItalic().run(), active: isActive('italic') },
    { label: 'Underline', icon: Underline, run: () => chain().toggleUnderline().run(), active: isActive('underline') },
    { label: 'Strikethrough', icon: Strikethrough, run: () => chain().toggleStrike().run(), active: isActive('strike') },
  ],
  [
    { label: 'Bulleted list', icon: List, run: () => chain().toggleBulletList().run(), active: isActive('bulletList') },
    { label: 'Numbered list', icon: ListOrdered, run: () => chain().toggleOrderedList().run(), active: isActive('orderedList') },
    { label: 'Quote', icon: Quote, run: () => chain().toggleBlockquote().run(), active: isActive('blockquote') },
  ],
  [
    { label: 'Link', icon: Link, run: openLinkDialog, active: isActive('link') },
    ...(props.uploadImage || props.pickImage
      ? [{ label: 'Image', icon: ImagePlus, run: addImage, busy: () => uploading.value, disabled: () => uploading.value }]
      : []),
    { label: 'Divider', icon: Minus, run: () => chain().setHorizontalRule().run() },
  ],
  [
    { label: 'Undo', icon: Undo2, run: () => chain().undo().run(), disabled: () => !editor.value?.can().undo() },
    { label: 'Redo', icon: Redo2, run: () => chain().redo().run(), disabled: () => !editor.value?.can().redo() },
  ],
];
</script>
