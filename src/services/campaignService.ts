import { apiService, type ApiResponse } from '@/config/api';
import type { PaginatedResponse } from '@/types';
import { toQuery } from '@/utils/query';

export type CampaignStatus = 'draft' | 'scheduled' | 'preparing' | 'sending' | 'paused' | 'completed' | 'cancelled' | 'failed';
export type RecipientStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'skipped' | 'bounced';
export type SuppressionReason = 'unsubscribed' | 'bounced' | 'complained' | 'manual';

/** One app in the audience: its stores, narrowed by plan, plan status and trial. */
export interface AudienceApp {
  app_id: number;
  /** Empty = every plan. */
  plan_names: string[];
  /** Empty = any status. */
  plan_status: string[];
  has_trial: boolean | null;
}

/** Who a campaign goes to. Apps are OR-ed; the global filters apply to all of them. */
export interface CampaignAudience {
  apps: AudienceApp[];
  /** Off = uninstalled stores too (win-back). */
  active_only: boolean;
  shopify_plans: string[];
  installed_from: string | null;
  installed_to: string | null;
  timezone: string | null;
}

export interface UserRef {
  id: number;
  name: string;
}

export interface Campaign {
  id: number;
  name: string;
  subject: string | null;
  status: CampaignStatus;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  /** Accepted by the provider, then refused by the merchant's mail server. */
  bounced_count: number;
  /** Delivered, then marked as spam. */
  complained_count: number;
  error: string | null;
  created_by: UserRef | null;
  sent_by: UserRef | null;
  scheduled_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
  // Present on a single campaign (show, save), not in the list.
  preheader?: string | null;
  from_name?: string | null;
  reply_to?: string | null;
  body_html?: string | null;
  body_json?: Record<string, unknown> | null;
  audience?: CampaignAudience;
  mail_provider?: string | null;
  /** Failed emails Retry would send again (not addresses refused outright). */
  retryable_count?: number;
}

/** The counters and status pushed live over the campaign's channel. */
export type CampaignProgress = Pick<
  Campaign,
  | 'id'
  | 'status'
  | 'total_recipients'
  | 'sent_count'
  | 'failed_count'
  | 'skipped_count'
  | 'bounced_count'
  | 'complained_count'
  | 'error'
  | 'scheduled_at'
  | 'started_at'
  | 'finished_at'
>;

export interface CampaignInput {
  name: string;
  subject: string | null;
  preheader: string | null;
  from_name: string | null;
  reply_to: string | null;
  body_html: string | null;
  body_json: Record<string, unknown> | null;
  audience: CampaignAudience;
}

export interface AudienceOptions {
  apps: { id: number; app_name: string; plans: string[] }[];
  plan_statuses: string[];
  shopify_plans: string[];
  /** OpenAI is set up, so "Write with AI" is offered. */
  ai_available: boolean;
}

/** What "Write with AI" returns; nothing is saved until the user saves. */
export interface AiDraft {
  subject: string;
  preheader: string;
  body_html: string;
}

/** One message in a Write with AI conversation. */
export type AiTurn = { role: 'user'; text: string; image: File | null } | { role: 'assistant'; draft: AiDraft };

export interface AudienceSample {
  installation_id: number;
  store_name: string;
  store_url: string;
  email: string;
  app_name: string;
  app_names: string;
  plan_name: string | null;
  is_active: boolean;
}

/** "1,284 installations → 1,120 unique emails → 37 unsubscribed → 1,083 will receive this" */
export interface AudiencePreview {
  installations: number;
  no_email: number;
  unique_emails: number;
  duplicates: number;
  suppressed: number;
  will_receive: number;
  sample: AudienceSample[];
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
  sample: { installation_id: number; store_name: string; email: string } | null;
}

export interface CampaignRecipient {
  id: number;
  email: string;
  status: RecipientStatus;
  error: string | null;
  /** The address was refused outright; Retry leaves it alone. */
  permanent_failure: boolean;
  attempts: number;
  sent_at: string | null;
  bounced_at: string | null;
  complained_at: string | null;
  store_name: string | null;
  store_url: string | null;
  app_name: string | null;
}

export interface CampaignFilters {
  status?: CampaignStatus;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface Suppression {
  id: number;
  email: string;
  reason: SuppressionReason;
  detail: string | null;
  /** Unsubscribes and spam complaints were the merchant's choice: not removable. */
  removable: boolean;
  campaign: { id: number; name: string } | null;
  created_by: UserRef | null;
  created_at: string;
}

export interface SuppressionFilters {
  reason?: SuppressionReason;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface SuppressionList extends ApiResponse<PaginatedResponse<Suppression>> {
  counts: Partial<Record<SuppressionReason, number>>;
}

export interface SuppressionAddResult extends ApiResponse<null> {
  added: number;
  already: number;
  invalid: string[];
}

export interface RecipientFilters {
  status?: RecipientStatus;
  search?: string;
  page?: number;
  per_page?: number;
}

/** Shared by every campaign. */
export interface CampaignSettings {
  /** Printed in every footer; null when none is set. */
  postal_address: string | null;
}

export const campaignService = {
  settings(): Promise<ApiResponse<CampaignSettings>> {
    return apiService.get<CampaignSettings>('/campaigns/settings');
  },

  updateSettings(data: CampaignSettings): Promise<ApiResponse<CampaignSettings>> {
    return apiService.put<CampaignSettings>('/campaigns/settings', data);
  },

  list(filters?: CampaignFilters): Promise<ApiResponse<PaginatedResponse<Campaign>>> {
    return apiService.get<PaginatedResponse<Campaign>>(`/campaigns${toQuery(filters, { skipEmpty: true })}`);
  },

  get(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.get<Campaign>(`/campaigns/${id}`);
  },

  create(data: CampaignInput): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>('/campaigns', data);
  },

  update(id: number, data: CampaignInput): Promise<ApiResponse<Campaign>> {
    return apiService.put<Campaign>(`/campaigns/${id}`, data);
  },

  delete(id: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/campaigns/${id}`);
  },

  duplicate(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/duplicate`);
  },

  audienceOptions(): Promise<ApiResponse<AudienceOptions>> {
    return apiService.get<AudienceOptions>('/campaigns/audience-options');
  },

  audiencePreview(audience: CampaignAudience): Promise<ApiResponse<AudiencePreview>> {
    return apiService.post<AudiencePreview>('/campaigns/audience-preview', { audience });
  },

  /** Unsaved content, rendered as a recipient would get it. */
  preview(data: {
    subject: string | null;
    preheader: string | null;
    body_html: string | null;
    audience: CampaignAudience;
  }): Promise<ApiResponse<RenderedEmail>> {
    return apiService.post<RenderedEmail>('/campaigns/preview', data);
  },

  sendTest(id: number, emails: string[]): Promise<ApiResponse<null>> {
    return apiService.post<null>(`/campaigns/${id}/test`, { emails });
  },

  send(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/send`);
  },

  pause(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/pause`);
  },

  resume(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/resume`);
  },

  cancel(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/cancel`);
  },

  /** Send later; `at` is an ISO 8601 timestamp. */
  schedule(id: number, at: string): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/schedule`, { scheduled_at: at });
  },

  /** Back to a draft. */
  unschedule(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/unschedule`);
  },

  retryFailed(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/retry-failed`);
  },

  suppressions(filters?: SuppressionFilters): Promise<SuppressionList> {
    return apiService.get<PaginatedResponse<Suppression>>(`/campaigns/suppressions${toQuery(filters, { skipEmpty: true })}`) as Promise<SuppressionList>;
  },

  /** `emails`: one per line, or separated by commas. */
  addSuppressions(emails: string, detail: string | null): Promise<SuppressionAddResult> {
    return apiService.post<null>('/campaigns/suppressions', { emails, detail }) as Promise<SuppressionAddResult>;
  },

  removeSuppression(id: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/campaigns/suppressions/${id}`);
  },

  recipients(id: number, filters?: RecipientFilters): Promise<ApiResponse<PaginatedResponse<CampaignRecipient>>> {
    return apiService.get<PaginatedResponse<CampaignRecipient>>(`/campaigns/${id}/recipients${toQuery(filters, { skipEmpty: true })}`);
  },

  /** Draft the email with AI from a description and/or a screenshot. */
  /**
   * A first draft, or - with `history`, the conversation so far - a revision
   * of its last draft. Nothing is kept server-side, so the whole conversation
   * (screenshots included) is sent each time.
   */
  aiDraft(input: { prompt: string; image: File | null; appIds: number[]; history?: AiTurn[] }): Promise<ApiResponse<AiDraft>> {
    const form = new FormData();
    form.append('prompt', input.prompt);
    if (input.image) form.append('image', input.image);
    input.appIds.forEach((id) => form.append('app_ids[]', String(id)));
    (input.history ?? []).forEach((turn, i) => {
      form.append(`history[${i}][role]`, turn.role);
      if (turn.role === 'user') {
        form.append(`history[${i}][text]`, turn.text);
        if (turn.image) form.append(`history[${i}][image]`, turn.image);
      } else {
        form.append(`history[${i}][subject]`, turn.draft.subject);
        form.append(`history[${i}][preheader]`, turn.draft.preheader);
        form.append(`history[${i}][body_html]`, turn.draft.body_html);
      }
    });
    return apiService.postForm<AiDraft>('/campaigns/ai-draft', form);
  },

  /** An image placed inside the body by the editor; returns its public URL. */
  async uploadBodyImage(file: File): Promise<string> {
    const form = new FormData();
    form.append('image', file);
    const { data } = await apiService.postForm<{ url: string }>('/campaigns/body-images', form);
    return data.url;
  },
};
