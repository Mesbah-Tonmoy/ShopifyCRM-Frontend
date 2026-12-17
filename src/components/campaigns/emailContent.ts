import type { EmailContent } from '@/services/campaignService';

/** An email while it is being written: text fields are never null. */
export interface EmailContentForm {
  subject: string;
  preheader: string;
  from_name: string;
  reply_to: string;
  body_html: string;
  body_json: Record<string, unknown> | null;
}

export const emptyContent = (): EmailContentForm => ({ subject: '', preheader: '', from_name: '', reply_to: '', body_html: '', body_json: null });

export const toContentForm = (data: Partial<EmailContent>): EmailContentForm => ({
  subject: data.subject ?? '',
  preheader: data.preheader ?? '',
  from_name: data.from_name ?? '',
  reply_to: data.reply_to ?? '',
  body_html: data.body_html ?? '',
  body_json: data.body_json ?? null,
});

export const contentPayload = (form: EmailContentForm): EmailContent => ({
  subject: form.subject.trim() || null,
  preheader: form.preheader.trim() || null,
  from_name: form.from_name.trim() || null,
  reply_to: form.reply_to.trim() || null,
  body_html: form.body_html || null,
  body_json: form.body_json,
});

/** No text and no image. */
export const isEmptyBody = (html: string) => !html.replace(/<(?!img)[^>]*>/g, '').trim();

/** Addresses typed into one field, separated by commas, spaces or lines. */
export const parseEmails = (text: string) => text.split(/[\s,;]+/).map((email) => email.trim()).filter(Boolean);
