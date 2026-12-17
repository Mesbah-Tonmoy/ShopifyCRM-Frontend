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
      <div class="flex flex-wrap items-center gap-2">
        <FieldLabel>Body</FieldLabel>
        <span class="flex-1" />
        <Button v-if="aiAvailable" variant="ghost" size="sm" @click="aiOpen = true">
          <Sparkles />
          Write with AI
        </Button>
        <VariablePicker @pick="(text) => bodyEditor?.insertText(text)" />
      </div>
      <RichTextEditor
        ref="bodyEditor"
        v-model="content.body_html"
        :json="initialJson"
        placeholder="Write the email. Variables like {{store_name}} are filled in for each store."
        aria-label="Body"
        :invalid="!!errors.body_html"
        :upload-image="campaignService.uploadBodyImage"
        @update:json="(json) => (content.body_json = json)"
      />
      <FieldDescription>An unsubscribe link and the footer are added to every email automatically.</FieldDescription>
      <AiDraftDialog
        v-model:open="aiOpen"
        :app-ids="appIds"
        :replaces="!!content.subject.trim() || !!content.preheader.trim() || !isEmptyBody(content.body_html)"
        @apply="applyAiDraft"
      />
      <FieldError v-if="errors.body_html">{{ errors.body_html }}</FieldError>
    </Field>

    <FieldSet class="gap-3">
      <FieldLegend variant="label">Sender</FieldLegend>
      <FieldDescription>Optional. Left empty, the active email provider's sender name and reply-to are used.</FieldDescription>
      <div class="grid gap-4 sm:grid-cols-2">
        <Field :data-invalid="!!errors.from_name || undefined">
          <FieldLabel for="campaign-from-name">From name</FieldLabel>
          <Input id="campaign-from-name" v-model="content.from_name" maxlength="100" placeholder="e.g. The Upsell Pro team" />
          <FieldError v-if="errors.from_name">{{ errors.from_name }}</FieldError>
        </Field>
        <Field :data-invalid="!!errors.reply_to || undefined">
          <FieldLabel for="campaign-reply-to">Reply-to address</FieldLabel>
          <Input id="campaign-reply-to" v-model="content.reply_to" type="email" maxlength="255" placeholder="support@example.com" />
          <FieldError v-if="errors.reply_to">{{ errors.reply_to }}</FieldError>
        </Field>
      </div>
    </FieldSet>
  </FieldGroup>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Sparkles } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import RichTextEditor from '@/components/common/RichTextEditor.vue';
import { campaignService, type AiDraft } from '@/services/campaignService';
import { toast } from '@/utils/toast';
import AiDraftDialog from './AiDraftDialog.vue';
import VariablePicker from './VariablePicker.vue';
import { isEmptyBody, type EmailContentForm } from './emailContent';

/**
 * Everything that makes up an email: subject, preview text, body and sender.
 * Used for a campaign and for an email edited for new installs. The default
 * slot puts fields of the page's own on top.
 */
defineProps<{
  errors: Record<string, string>;
  /** The saved document the body opens with. */
  initialJson: Record<string, unknown> | null;
  aiAvailable?: boolean;
  /** The audience's apps, for Write with AI. */
  appIds: number[];
}>();
/** The page's reactive form, changed in place. */
const content = defineModel<EmailContentForm>({ required: true });

const bodyEditor = ref<InstanceType<typeof RichTextEditor> | null>(null);
const aiOpen = ref(false);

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

const applyAiDraft = (draft: AiDraft) => {
  const form = content.value;
  const before = { subject: form.subject, preheader: form.preheader, body_html: form.body_html, body_json: form.body_json };
  form.subject = draft.subject;
  form.preheader = draft.preheader;
  form.body_html = draft.body_html;
  // The editor's saved document no longer matches; reopen from the HTML.
  form.body_json = null;
  toast.success('Draft written', {
    description: 'Check it over, especially links and facts, before sending.',
    action: {
      label: 'Undo',
      onClick: () => Object.assign(form, before),
    },
  });
};
</script>
