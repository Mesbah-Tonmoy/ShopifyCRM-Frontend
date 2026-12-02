import { apiService, type ApiResponse } from '@/config/api';
import { withPasswordConfirmation } from '@/services/accountService';

/** A portal the signed-in user can open (dashboard "My Portals", sidebar). */
export interface MyPortal {
  key: string;
  name: string;
  description: string | null;
  url: string;
  /** Their first coarse role in that portal, if any. */
  role: string | null;
  roles: string[];
}

/** A portal as the registry (Settings → Portal Registry) shows it. */
export interface RegisteredPortal {
  id: number;
  key: string;
  name: string;
  description: string | null;
  url: string;
  client_id: string;
  redirect_uris: string[];
  post_logout_redirect_uris: string[];
  roles: string[];
  access_permission: string;
  is_active: boolean;
  last_sign_in_at: string | null;
  created_at: string | null;
  /** Only in the response that created or rotated it. */
  client_secret?: string;
}

export interface RegistryMeta {
  issuer: string;
  default_roles: string[];
}

export interface PortalPayload {
  key?: string;
  name: string;
  description: string | null;
  url: string;
  redirect_uris: string[];
  post_logout_redirect_uris: string[];
  roles: string[];
  is_active: boolean;
}

export const portalService = {
  getMine() {
    return apiService.get<MyPortal[]>('/me/portals');
  },

  /** The name of a portal, for the "no access" page. */
  getSummary(key: string) {
    return apiService.get<{ key: string; name: string }>(`/portals/${encodeURIComponent(key)}/summary`);
  },

  /** The portal a sign-in started at, for "Sign in to continue to …". */
  getSsoIntent(intent: string) {
    return apiService.get<{ portal: { key: string; name: string } } | null>(`/auth/sso-intent/${intent}`);
  },

  // ------------------------------------------------------------ Registry

  /** The list plus `meta` (issuer, default roles) for the "connecting a portal" notice. */
  getRegistry() {
    return apiService.get<RegisteredPortal[]>('/portals') as Promise<ApiResponse<RegisteredPortal[]> & { meta: RegistryMeta }>;
  },

  /** Asks for the admin's password first if it was not confirmed recently. Null if cancelled. */
  create(data: PortalPayload) {
    return withPasswordConfirmation(() => apiService.post<RegisteredPortal>('/portals', data));
  },

  update(id: number, data: PortalPayload) {
    return apiService.put<RegisteredPortal>(`/portals/${id}`, data);
  },

  rotateSecret(id: number) {
    return withPasswordConfirmation(() => apiService.post<RegisteredPortal>(`/portals/${id}/rotate-secret`));
  },

  remove(id: number) {
    return withPasswordConfirmation(() => apiService.delete<null>(`/portals/${id}`));
  },
};
