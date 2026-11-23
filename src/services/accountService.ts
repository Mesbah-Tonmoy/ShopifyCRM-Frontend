import { apiService, type ApiError } from '@/config/api';
import { confirmDialog } from '@/utils/confirm';
import { toast } from '@/utils/toast';
import type { TwoFactorMethod, User } from '@/types';

/** Password rules, mirrored from the API (Password::defaults()). */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 72;

export interface InvitationCheck {
  valid: boolean;
  name?: string;
  email?: string;
  message?: string;
}

export interface TotpSetup {
  method: 'totp';
  secret: string;
  otpauth_url: string;
  /** Inline SVG markup, generated server-side. */
  qr_svg: string;
}

export interface EmailSetup {
  method: 'email';
  email_hint: string;
}

export interface ActiveSession {
  id: string;
  ip_address: string | null;
  device: { browser: string; platform: string; is_mobile: boolean; label: string };
  last_active_at: string;
  is_current: boolean;
}

export interface AccountEvent {
  id: number;
  event: string;
  ip_address: string | null;
  device: string;
  metadata: Record<string, unknown> | null;
  by_someone_else: boolean;
  created_at: string;
}

/**
 * Run an action that sits behind the API's `password.confirm` middleware.
 * On a 423 the user is asked for their password, which is confirmed, and the
 * action runs again. Returns null if they cancel.
 */
export async function withPasswordConfirmation<T>(action: () => Promise<T>): Promise<T | null> {
  try {
    return await action();
  } catch (err) {
    if ((err as ApiError).status !== 423) throw err;
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const { confirmed, value } = await confirmDialog({
      title: 'Confirm your password',
      description: 'For your security, enter your password to continue.',
      confirmText: 'Confirm',
      input: {
        type: 'password',
        label: 'Password',
        validate: (v) => (String(v ?? '').length ? null : 'Enter your password.'),
      },
    });

    if (!confirmed) return null;

    try {
      await apiService.post('/auth/confirm-password', { password: value });
      return await action();
    } catch (err) {
      const error = err as ApiError;
      if (error.status !== 422) throw err;
      toast.error(error.errors?.password?.[0] ?? 'That password is not correct.');
    }
  }

  return null;
}

export const accountService = {
  // Emailed links (public)
  forgotPassword(email: string) {
    return apiService.post<null>('/auth/forgot-password', { email });
  },
  resetPassword(data: { token: string; email: string; password: string; password_confirmation: string }) {
    return apiService.post<null>('/auth/reset-password', data);
  },
  verifyInvitation(token: string, email: string) {
    return apiService.post<InvitationCheck>('/auth/invitation/verify', { token, email });
  },
  acceptInvitation(data: { token: string; email: string; password: string; password_confirmation: string }) {
    return apiService.post<{ user: User }>('/auth/set-password', data);
  },

  // Sign-in, second step
  twoFactorChallenge(data: { code?: string; recovery_code?: string; trust_device?: boolean }) {
    return apiService.post<{ user: User }>('/auth/two-factor-challenge', data);
  },
  resendChallengeCode() {
    return apiService.post<null>('/auth/two-factor-challenge/resend');
  },

  // Own password
  updatePassword(data: { current_password?: string; password: string; password_confirmation: string }) {
    return apiService.put<{ user: User }>('/auth/password', data);
  },

  // Two-step verification
  enableTwoFactor(method: TwoFactorMethod) {
    return withPasswordConfirmation(() => apiService.post<TotpSetup | EmailSetup>('/auth/two-factor', { method }));
  },
  sendSetupCode() {
    return apiService.post<null>('/auth/two-factor/send-code');
  },
  confirmTwoFactor(code: string) {
    return apiService.post<{ recovery_codes: string[]; user: User }>('/auth/two-factor/confirm', { code });
  },
  disableTwoFactor() {
    return withPasswordConfirmation(() => apiService.delete<{ user: User }>('/auth/two-factor'));
  },
  /** Drops an unconfirmed setup. No password prompt: nothing was on yet. */
  cancelTwoFactorSetup() {
    return apiService.delete<{ user: User }>('/auth/two-factor');
  },
  regenerateRecoveryCodes() {
    return withPasswordConfirmation(() => apiService.post<{ recovery_codes: string[] }>('/auth/two-factor/recovery-codes'));
  },

  // Sessions and activity
  sessions() {
    return apiService.get<{ supported: boolean; sessions: ActiveSession[] }>('/auth/sessions');
  },
  revokeSession(id: string) {
    return apiService.delete<null>(`/auth/sessions/${id}`);
  },
  revokeOtherSessions() {
    return apiService.delete<{ count: number }>('/auth/sessions/others');
  },
  activity() {
    return apiService.get<AccountEvent[]>('/auth/activity');
  },
};
