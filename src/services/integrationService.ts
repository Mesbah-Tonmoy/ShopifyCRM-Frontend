import { apiService } from '@/config/api';

export interface Integration {
    id: number;
    key: string;
    name: string;
    is_enabled: boolean;
    config: Record<string, string> | null;
    created_at: string;
    updated_at: string;
}

export interface GoogleChatSpace {
    id: number;
    name: string;
    webhook_url: string;
    events: string[];
    app_scope: 'all' | 'selected';
    app_ids: number[];
    is_enabled: boolean;
}

export type GoogleChatSpaceInput = Omit<GoogleChatSpace, 'id'>;

export interface GoogleChatOptions {
    events: { key: string; label: string }[];
    apps: { id: number; app_name: string }[];
}

/** OpenAI settings. The key itself is never sent back, only whether one is set. */
export interface OpenAiSettings {
    is_enabled: boolean;
    model: string | null;
    has_api_key: boolean;
    /** e.g. "…a1b2" */
    api_key_hint: string | null;
}

export const integrationService = {
    async getOpenAi() {
        return apiService.get<OpenAiSettings>('/integrations/openai');
    },

    /** Leave `api_key` out (or empty) to keep the stored key. */
    async saveOpenAi(data: { is_enabled: boolean; model: string | null; api_key?: string }) {
        return apiService.put<OpenAiSettings>('/integrations/openai', data);
    },

    /** Checks the typed key, or the stored one; resolves to the models it may use. */
    async testOpenAi(apiKey?: string) {
        return apiService.post<{ models: string[] }>('/integrations/openai/test', apiKey ? { api_key: apiKey } : {});
    },

    async getAll() {
        return apiService.get<Integration[]>('/integrations');
    },

    async update(key: string, data: { is_enabled?: boolean; config?: Record<string, string> }) {
        return apiService.put<Integration>(`/integrations/${key}`, data);
    },

    async getGoogleChatOptions() {
        return apiService.get<GoogleChatOptions>('/integrations/google-chat/options');
    },

    async getGoogleChatSpaces() {
        return apiService.get<GoogleChatSpace[]>('/integrations/google-chat/spaces');
    },

    async createGoogleChatSpace(data: GoogleChatSpaceInput) {
        return apiService.post<GoogleChatSpace>('/integrations/google-chat/spaces', data);
    },

    async updateGoogleChatSpace(id: number, data: GoogleChatSpaceInput) {
        return apiService.put<GoogleChatSpace>(`/integrations/google-chat/spaces/${id}`, data);
    },

    async deleteGoogleChatSpace(id: number) {
        return apiService.delete<null>(`/integrations/google-chat/spaces/${id}`);
    },

    async testGoogleChat(webhookUrl: string) {
        return apiService.post<null>('/integrations/google-chat/test', { webhook_url: webhookUrl });
    },
};
