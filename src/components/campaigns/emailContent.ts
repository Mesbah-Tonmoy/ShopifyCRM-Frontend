import { findCountdown } from './countdown';
import type { CampaignAudience, ContentMode, EmailContent } from '@/services/campaignService';

/** An email while it is being written: text fields are never null. */
export interface EmailContentForm {
  subject: string;
  preheader: string;
  from_name: string;
  from_email: string;
  reply_to: string;
  /** Which of the two below is sent. */
  content_mode: ContentMode;
  body_html: string;
  body_json: Record<string, unknown> | null;
  /** The design in use. Saved through its versions, not with the form. */
  template_html: string;
}

/** What a preview is made from. */
export type EmailPreviewSource = Pick<EmailContentForm, 'subject' | 'preheader' | 'content_mode' | 'body_html' | 'template_html'> & { audience: CampaignAudience };

export const emptyContent = (): EmailContentForm => ({
  subject: '',
  preheader: '',
  from_name: '',
  from_email: '',
  reply_to: '',
  content_mode: 'template',
  body_html: '',
  body_json: null,
  template_html: '',
});

export const toContentForm = (data: Partial<EmailContent> & { template_html?: string | null }): EmailContentForm => ({
  subject: data.subject ?? '',
  preheader: data.preheader ?? '',
  from_name: data.from_name ?? '',
  from_email: data.from_email ?? '',
  reply_to: data.reply_to ?? '',
  content_mode: data.content_mode ?? 'editor',
  body_html: data.body_html ?? '',
  body_json: data.body_json ?? null,
  template_html: data.template_html ?? '',
});

export const contentPayload = (form: EmailContentForm): EmailContent => ({
  subject: form.subject.trim() || null,
  preheader: form.preheader.trim() || null,
  from_name: form.from_name.trim() || null,
  from_email: form.from_email.trim() || null,
  reply_to: form.reply_to.trim() || null,
  content_mode: form.content_mode,
  body_html: form.body_html || null,
  body_json: form.body_json,
});

/** What each error on the content step is about, for useFormErrors. */
export const contentErrorFields = (form: EmailContentForm) => ({
  subject: () => form.subject,
  preheader: () => form.preheader,
  from_name: () => form.from_name,
  from_email: () => form.from_email,
  reply_to: () => form.reply_to,
  body_html: () => [form.content_mode, form.body_html, form.template_html],
});

/** The form as text, to tell whether something is unsaved. */
export const contentSnapshot = (form: EmailContentForm): string => JSON.stringify({ ...form, body_json: null, template_html: null });

/** A snapshot of which the server has since been told that the design is sent. */
export const withDesignSaved = (snapshot: string): string => JSON.stringify({ ...JSON.parse(snapshot), content_mode: 'template' });

/** The HTML that is sent. */
export const sentHtml = (form: Pick<EmailContentForm, 'content_mode' | 'body_html' | 'template_html'>) =>
  form.content_mode === 'template' ? form.template_html : form.body_html;

/** No text and no image. */
export const isEmptyBody = (html: string) => !html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<(?!img)[^>]*>/g, '').trim();

/** Shown in place of an email that has nothing in it yet. */
export const PREVIEW_PLACEHOLDER = '<p style="font-family:sans-serif;color:#71717a;text-align:center;padding:48px 16px">The preview appears here.</p>';

/** What can be clicked in the preview of a design. */
export const replaceHint = (html: string): string => {
  const hasImages = /<img\b/i.test(html);
  if (findCountdown(html)) return hasImages ? 'Click an image to replace it, or the countdown to change it.' : 'Click the countdown to change it.';
  return hasImages ? 'Click an image to replace it.' : '';
};

/** What to add before it can be sent; null when there is something. */
export const missingBody = (form: EmailContentForm) => (isEmptyBody(sentHtml(form)) ? (form.content_mode === 'template' ? 'a design' : 'a body') : null);

/** Addresses typed into one field, separated by commas, spaces or lines. */
export const parseEmails = (text: string) => text.split(/[\s,;]+/).map((email) => email.trim()).filter(Boolean);
