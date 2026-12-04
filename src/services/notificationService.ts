import { apiService, type ApiResponse } from '@/config/api';

export interface AnnouncementNotificationData {
  announcement_id: number;
  title: string;
  summary: string;
  category: string;
  category_label: string;
  /** Sent with "Send test to me": only the author got it. */
  test: boolean;
}

export interface AppNotification {
  id: string;
  type: 'announcement.published' | string;
  data: AnnouncementNotificationData;
  read_at: string | null;
  created_at: string;
}

export const notificationService = {
  list(limit = 15): Promise<ApiResponse<{ items: AppNotification[]; unread_count: number }>> {
    return apiService.get<{ items: AppNotification[]; unread_count: number }>(`/notifications?limit=${limit}`);
  },

  unreadCount(): Promise<ApiResponse<{ unread_count: number }>> {
    return apiService.get<{ unread_count: number }>('/notifications/unread-count');
  },

  markRead(id: string): Promise<ApiResponse<null>> {
    return apiService.post<null>(`/notifications/${id}/read`);
  },

  markAllRead(): Promise<ApiResponse<null>> {
    return apiService.post<null>('/notifications/read-all');
  },
};
