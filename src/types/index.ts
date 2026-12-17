// src/types/index.ts

export interface Permission {
  id: number;
  name: string;
  slug: string;
  description?: string;
}

export interface Role {
  id: number;
  name: string;
  slug: string;
  description?: string;
  permissions?: Permission[];
}

/** The signed-in user's own account setup, as /api/user reports it. */
export interface SecuritySummary {
  has_password: boolean;
  /** Has never chosen their own password (an admin typed it, or Google-only). */
  must_set_password: boolean;
  two_factor_enabled: boolean;
  two_factor_method: TwoFactorMethod | null;
  /** Policy makes this account turn 2FA on before using the CRM. */
  two_factor_required: boolean;
  /** Can change users/roles/permissions and has no 2FA yet. */
  two_factor_recommended: boolean;
  recovery_codes_left: number;
  password_set_at: string | null;
}

export type TwoFactorMethod = 'totp' | 'email';

export interface User {
  id: number;
  name: string;
  email: string;
  image?: string;
  email_verified_at: string | null;
  /** 'invited' until they choose a password from their invite link. */
  status?: 'invited' | 'active';
  /** The invite link has run out; it needs resending. */
  invite_expired?: boolean;
  two_factor_enabled?: boolean;
  invited_at?: string | null;
  last_login_at?: string | null;
  roles?: Role[];
  created_at: string;
  updated_at: string;
  /** Only on the signed-in user. */
  security?: SecuritySummary;
  /** Only on the signed-in user: holds the super-admin role (Announcements). */
  is_super_admin?: boolean;
}

export interface App {
  id: number;
  app_name: string;
  app_url: string | null;
  app_store_url: string | null;
  icon: string | null;
  last_synced: string | null;
  created_at: string;
  updated_at: string;
  installations_count?: number;
  active_installations_count?: number;
  pricing_plans_count?: number;
}

export interface Installation {
  id: number;
  app_id: number;
  store_name: string;
  store_url: string;
  email: string;
  shop_owner_name: string | null;
  currency: string;
  /** IANA name, e.g. "Asia/Dhaka"; reported by the app. */
  timezone: string | null;
  /** ISO 3166-1 alpha-2, e.g. "BD"; reported by the app. */
  country_code: string | null;
  shopify_plan: string | null;
  app_plan: string | null;
  plan_started_at: string | null;
  plan_expires_at: string | null;
  is_active: boolean;
  install_count: number;
  installed_at: string | null;
  created_at: string;
  updated_at: string;
  app?: App;
}

export interface PaginatedResponse<T> {
  current_page: number;
  data: T[];
  first_page_url: string;
  from: number | null;
  last_page: number;
  last_page_url: string;
  links: Array<{
    url: string | null;
    label: string;
    active: boolean;
  }>;
  next_page_url: string | null;
  path: string;
  per_page: number;
  prev_page_url: string | null;
  to: number | null;
  total: number;
}

export interface LoginCredentials {
  email: string;
  password: string;
  remember: boolean;
}

/** /api/login: either signed in, or waiting for a verification code. */
export type LoginResponse =
  | { user: User; two_factor_required?: undefined }
  | {
      two_factor_required: true;
      method: TwoFactorMethod;
      /** Masked address the code went to, for the email method. */
      email_hint: string | null;
      expires_in: number;
    };

export interface AppStats {
  total_installations: number;
  active_installations: number;
  inactive_installations: number;
  installations_with_active_plan: number;
  total_reinstalls: number;
  plans_distribution: Array<{
    app_plan: string;
    count: number;
  }>;
}