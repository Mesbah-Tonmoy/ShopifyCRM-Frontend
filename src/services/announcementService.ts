import { apiService, type ApiResponse } from '@/config/api';
import type { PaginatedResponse } from '@/types';
import { toQuery } from '@/utils/query';

export type AnnouncementCategory = 'new_feature' | 'improvement' | 'fix' | 'maintenance';
export type AnnouncementStatus = 'draft' | 'published';

export type AnnouncementAudience = { type: 'all' } | { type: 'roles'; role_ids: number[] };

/** A CRM Update. The editor fields are present only for super admins. */
export interface Announcement {
  id: number;
  title: string;
  category: AnnouncementCategory;
  category_label: string;
  summary: string | null;
  excerpt: string;
  body_html: string;
  image_url: string | null;
  link_url: string | null;
  link_label: string | null;
  status: AnnouncementStatus;
  published_at: string | null;
  is_unread: boolean;
  body_json?: Record<string, unknown> | null;
  audience?: AnnouncementAudience;
  send_email?: boolean;
  recipients_count?: number;
  read_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface AnnouncementInput {
  title: string;
  category: AnnouncementCategory;
  summary: string | null;
  body_html: string;
  body_json: Record<string, unknown> | null;
  link_url: string | null;
  link_label: string | null;
  audience: AnnouncementAudience;
  send_email: boolean;
}

export interface AnnouncementFilters {
  category?: AnnouncementCategory;
  status?: 'all' | 'draft' | 'published';
  page?: number;
  per_page?: number;
}

export const announcementService = {
  list(filters?: AnnouncementFilters): Promise<ApiResponse<PaginatedResponse<Announcement>>> {
    return apiService.get<PaginatedResponse<Announcement>>(`/announcements${toQuery(filters)}`);
  },

  get(id: number | string): Promise<ApiResponse<Announcement>> {
    return apiService.get<Announcement>(`/announcements/${id}`);
  },

  /** Opening an update on the CRM Updates page reads it. */
  markRead(id: number): Promise<ApiResponse<null>> {
    return apiService.post<null>(`/announcements/${id}/read`);
  },

  create(data: AnnouncementInput): Promise<ApiResponse<Announcement>> {
    return apiService.post<Announcement>('/announcements', data);
  },

  update(id: number, data: AnnouncementInput): Promise<ApiResponse<Announcement>> {
    return apiService.put<Announcement>(`/announcements/${id}`, data);
  },

  delete(id: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/announcements/${id}`);
  },

  publish(id: number): Promise<ApiResponse<Announcement>> {
    return apiService.post<Announcement>(`/announcements/${id}/publish`);
  },

  sendTest(id: number): Promise<ApiResponse<null>> {
    return apiService.post<null>(`/announcements/${id}/test`);
  },

  audienceCount(audience: AnnouncementAudience): Promise<ApiResponse<{ count: number }>> {
    return apiService.post<{ count: number }>('/announcements/audience-count', audience);
  },

  uploadCover(id: number, file: File): Promise<ApiResponse<{ image: string; image_url: string }>> {
    const form = new FormData();
    form.append('image', file);
    return apiService.postForm<{ image: string; image_url: string }>(`/announcements/${id}/image`, form);
  },

  removeCover(id: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/announcements/${id}/image`);
  },

  /** An image placed inside the body by the editor; returns its public URL. */
  async uploadBodyImage(file: File): Promise<string> {
    const form = new FormData();
    form.append('image', file);
    const { data } = await apiService.postForm<{ url: string }>('/announcements/body-images', form);
    return data.url;
  },
};
