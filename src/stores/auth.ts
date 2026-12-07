import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { apiService, type ApiError } from '@/config/api';
import type { User, LoginCredentials, LoginResponse, TwoFactorMethod } from '@/types';

/** Where sign-in stands while a verification code is awaited. */
export interface PendingTwoFactor {
  method: TwoFactorMethod;
  emailHint: string | null;
  remember: boolean;
}

/**
 * The signed-in user. The session itself lives in an httpOnly cookie the
 * browser manages; this store only knows who the API says is signed in.
 */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const pendingTwoFactor = ref<PendingTwoFactor | null>(null);
  /** Whether /api/user has been asked once since the page loaded. */
  const initialized = ref(false);
  /** The API could not say who is signed in (server error, offline). */
  const unavailable = ref(false);

  const isAuthenticated = computed(() => !!user.value);
  const security = computed(() => user.value?.security ?? null);
  /** Writing CRM Updates is for super admins alone (a role, not a permission). */
  const isSuperAdmin = computed(() => user.value?.is_super_admin === true);

  const setUser = (value: User | null) => {
    user.value = value;
    initialized.value = true;
  };

  /**
   * Returns 'ok' when signed in, 'two_factor' when a code is needed next,
   * or 'error' (with `error` set).
   */
  const login = async (credentials: LoginCredentials): Promise<'ok' | 'two_factor' | 'error'> => {
    try {
      loading.value = true;
      error.value = null;

      const { data } = await apiService.post<LoginResponse>('/login', credentials);

      if (data.two_factor_required) {
        pendingTwoFactor.value = {
          method: data.method,
          emailHint: data.email_hint,
          remember: credentials.remember,
        };
        return 'two_factor';
      }

      setUser(data.user);
      return 'ok';
    } catch (err: unknown) {
      const apiError = err as ApiError;
      error.value = apiError.errors?.email?.[0] || apiError.message || 'Login failed';
      return 'error';
    } finally {
      loading.value = false;
    }
  };

  const cancelTwoFactor = () => {
    pendingTwoFactor.value = null;
  };

  const logout = async () => {
    try {
      await apiService.post('/logout', {});
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      user.value = null;
      pendingTwoFactor.value = null;
    }
  };

  /** Ask the API who is signed in. A 401 just means nobody. */
  /**
   * Ask the API who is signed in. Only a 401 means "nobody": a server error
   * or a dropped connection says nothing about the session, so the user is
   * left as they were rather than shown the sign-in page.
   */
  const fetchUser = async (): Promise<'ok' | 'guest' | 'error'> => {
    try {
      const response = await apiService.get<User>('/user');
      setUser(response.data);
      unavailable.value = false;
      return 'ok';
    } catch (err) {
      if ((err as ApiError).status === 401) {
        setUser(null);
        unavailable.value = false;
        return 'guest';
      }

      return 'error';
    }
  };

  /** Called by the router before each navigation; hits the API only once. */
  /**
   * Called by the router before each navigation; hits the API once per page
   * load. A failure that is not a 401 is retried a couple of times; if the
   * API still cannot answer, `unavailable` is set and the next navigation
   * tries again.
   */
  const checkAuth = async () => {
    if (initialized.value) return;

    for (const delay of [0, 600, 1800]) {
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      if ((await fetchUser()) !== 'error') return;
    }

    unavailable.value = true;
  };

  /** The session ended under us (expired, or signed out from another device). */
  const sessionExpired = () => {
    user.value = null;
    pendingTwoFactor.value = null;
  };

  const hasPermission = (permissionSlug: string): boolean => {
    if (!user.value || !user.value.roles) return false;

    return user.value.roles.some(role =>
      role.permissions?.some(permission => permission.slug === permissionSlug)
    );
  };

  return {
    user,
    loading,
    error,
    pendingTwoFactor,
    initialized,
    unavailable,
    isAuthenticated,
    security,
    isSuperAdmin,
    login,
    cancelTwoFactor,
    logout,
    setUser,
    fetchUser,
    checkAuth,
    sessionExpired,
    hasPermission,
  };
});
