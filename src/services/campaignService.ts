import { apiService, type ApiResponse } from '@/config/api';
import type { PaginatedResponse } from '@/types';
import { toQuery } from '@/utils/query';

export type CampaignStatus = 'draft' | 'preparing' | 'sending' | 'paused' | 'completed' | 'cancelled' | 'failed';
export type RecipientStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'skipped';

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
  error: string | null;
  created_by: UserRef | null;
  sent_by: UserRef | null;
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
}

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
}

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
  attempts: number;
  sent_at: string | null;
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

export interface RecipientFilters {
  status?: RecipientStatus;
  search?: string;
  page?: number;
  per_page?: number;
}

export const campaignService = {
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

  recipients(id: number, filters?: RecipientFilters): Promise<ApiResponse<PaginatedResponse<CampaignRecipient>>> {
    return apiService.get<PaginatedResponse<CampaignRecipient>>(`/campaigns/${id}/recipients${toQuery(filters, { skipEmpty: true })}`);
  },

  /** An image placed inside the body by the editor; returns its public URL. */
  async uploadBodyImage(file: File): Promise<string> {
    const form = new FormData();
    form.append('image', file);
    const { data } = await apiService.postForm<{ url: string }>('/campaigns/body-images', form);
    return data.url;
  },
};
