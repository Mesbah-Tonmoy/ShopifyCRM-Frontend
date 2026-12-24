<template>
  <FieldGroup>
    <slot />

    <Field :data-invalid="!!errors.subject || undefined">
      <div class="flex items-center gap-2">
        <FieldLabel for="campaign-subject">Subject</FieldLabel>
        <span class="flex-1" />
        <VariablePicker :with-links="false" @pick="(text) => insertInto('subject', text)" />
      </div>
      <Input id="campaign-subject" v-model="content.subject" maxlength="255" placeholder="e.g. {{store_name}}, a gift for the holidays" :aria-invalid="!!errors.subject" />
      <FieldError v-if="errors.subject">{{ errors.subject }}</FieldError>
      <div v-if="!content.subject.trim() && design.suggestion" class="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2">
        <span class="min-w-0 flex-1 text-sm break-words"><span class="text-muted-foreground">Suggested by the AI: </span>{{ design.suggestion.subject }}</span>
        <Button variant="outline" size="sm" @click="design.useSuggestion()">Use it</Button>
      </div>
    </Field>

    <Field :data-invalid="!!errors.preheader || undefined">
      <div class="flex items-center gap-2">
        <FieldLabel for="campaign-preheader">Preview text</FieldLabel>
        <span class="text-sm text-muted-foreground">optional</span>
        <span class="flex-1" />
        <VariablePicker :with-links="false" @pick="(text) => insertInto('preheader', text)" />
      </div>
      <Input id="campaign-preheader" v-model="content.preheader" maxlength="255" placeholder="Shown after the subject in most inboxes" />
      <FieldError v-if="errors.preheader">{{ errors.preheader }}</FieldError>
    </Field>

    <Field :data-invalid="!!errors.body_html || undefined">
      <Tabs v-model="content.content_mode" class="gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <FieldLabel>Body</FieldLabel>
          <span class="flex-1" />
          <TabsList aria-label="How to write the body">
            <!-- Opens the window each time, not only when it was the other one. -->
            <TabsTrigger value="template" @click="editor.show()"><CodeXml />Code editor</TabsTrigger>
            <TabsTrigger value="editor"><PencilLine />Manual editor</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="editor" class="flex flex-col gap-3">
          <RichTextEditor
            ref="bodyEditor"
            v-model="content.body_html"
            :json="content.body_json"
            placeholder="Write the email. Variables like {{store_name}} are filled in for each store."
            aria-label="Body"
            :invalid="!!errors.body_html"
            :pick-image="pickImage"
            @update:json="(json) => (content.body_json = json)"
          >
            <template #toolbar-end><VariablePicker @pick="(text) => bodyEditor?.insertText(text)" /></template>
          </RichTextEditor>
          <FieldDescription>An unsubscribe link and the footer are added to every email automatically.</FieldDescription>
          <MediaPickerDialog ref="picker" />
        </TabsContent>

        <TabsContent value="template">
          <CodeEditorCard :editor="editor" :design="design" :has-campaign="hasCampaign" />
        </TabsContent>
      </Tabs>
      <FieldError v-if="errors.body_html">{{ errors.body_html }}</FieldError>
    </Field>

    <FieldSet class="gap-3">
      <FieldLegend variant="label">Sender</FieldLegend>
      <FieldDescription>Optional. Left empty, the active email provider's sender and reply-to are used.</FieldDescription>
      <div class="grid gap-4 sm:grid-cols-2">
        <Field :data-invalid="!!errors.from_name || undefined">
          <FieldLabel for="campaign-from-name">From name</FieldLabel>
          <Input id="campaign-from-name" v-model="content.from_name" maxlength="100" placeholder="e.g. The Upsell Pro team" />
          <FieldError v-if="errors.from_name">{{ errors.from_name }}</FieldError>
        </Field>
        <Field :data-invalid="!!errors.from_email || undefined">
          <FieldLabel for="campaign-from-email">From email</FieldLabel>
          <Input id="campaign-from-email" v-model="content.from_email" type="email" maxlength="255" :placeholder="defaultFrom" :aria-invalid="!!errors.from_email" />
          <FieldError v-if="errors.from_email">{{ errors.from_email }}</FieldError>
        </Field>
        <Field :data-invalid="!!errors.reply_to || undefined">
          <FieldLabel for="campaign-reply-to">Reply-to address</FieldLabel>
          <Input id="campaign-reply-to" v-model="content.reply_to" type="email" maxlength="255" placeholder="support@example.com" />
          <FieldError v-if="errors.reply_to">{{ errors.reply_to }}</FieldError>
        </Field>
      </div>
      <FieldDescription v-if="otherDomain">
        Set up {{ otherDomain }} with your email provider first, or it may refuse the emails. Send yourself a test to be sure.
      </FieldDescription>
    </FieldSet>
  </FieldGroup>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { CodeXml, PencilLine } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import RichTextEditor from '@/components/common/RichTextEditor.vue';
import type { CodeEditor } from '@/composables/useCodeEditor';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { altOf } from '@/composables/useMediaLibrary';
import CodeEditorCard from './CodeEditorCard.vue';
import MediaPickerDialog from './MediaPickerDialog.vue';
import VariablePicker from './VariablePicker.vue';
import type { EmailContentForm } from './emailContent';

/**
 * Everything that makes up an email: subject, preview text, body and sender.
 * The body is written in the manual editor or as code (by hand or by AI); each
 * keeps its own content, and the tab that is open is what is sent. Used for a campaign
 * and for an email edited for new installs. The default slot puts fields of
 * the page's own on top.
 */
const props = defineProps<{
  errors: Record<string, string>;
  design: EmailDesign;
  editor: CodeEditor;
  /** False for a new campaign that was not saved yet. */
  hasCampaign: boolean;
  /** The email provider's address; not there until it is loaded. */
  defaultFrom?: string;
}>();
/** The page's reactive form, changed in place. */
const content = defineModel<EmailContentForm>({ required: true });

const bodyEditor = ref<InstanceType<typeof RichTextEditor> | null>(null);
const picker = ref<InstanceType<typeof MediaPickerDialog> | null>(null);

const domainOf = (address: string) => address.trim().toLowerCase().split('@')[1] ?? '';
/** The domain of a From email that is not the email provider's; '' while it is being typed. */
const otherDomain = computed(() => {
  const domain = domainOf(content.value.from_email);
  return props.defaultFrom && domain.includes('.') && !domain.endsWith('.') && domain !== domainOf(props.defaultFrom) ? domain : '';
});

const pickImage = async () => {
  const item = await picker.value?.pick();
  return item ? { src: item.url, alt: altOf(item) } : null;
};

/** Insert at the cursor of a plain text field. */
const insertInto = (field: 'subject' | 'preheader', text: string) => {
  const input = document.getElementById(`campaign-${field}`) as HTMLInputElement | null;
  const value = content.value[field];
  const start = input?.selectionStart ?? value.length;
  const end = input?.selectionEnd ?? value.length;
  content.value[field] = value.slice(0, start) + text + value.slice(end);
  requestAnimationFrame(() => {
    input?.focus();
    input?.setSelectionRange(start + text.length, start + text.length);
  });
};
</script>
