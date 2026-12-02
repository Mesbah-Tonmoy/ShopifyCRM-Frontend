import type { LocationQueryValue, RouteLocationRaw } from 'vue-router';
import { BACKEND_URL } from '@/config/api';

/**
 * Where to go after signing in. Only a path inside this app is honoured —
 * `?redirect=https://evil.example` or `//evil.example` must not turn the login
 * page into an open redirect.
 */
export function safeRedirect(value: LocationQueryValue | LocationQueryValue[] | undefined): RouteLocationRaw {
  const path = Array.isArray(value) ? value[0] : value;

  if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')) {
    return path;
  }

  return { name: 'dashboard' };
}

/**
 * A portal sign-in waiting for this one (`?sso=<id>`, set by the API's
 * /oauth/authorize). Only the ID is ever read from the URL.
 */
export function ssoIntent(value: LocationQueryValue | LocationQueryValue[] | undefined): string | null {
  const id = Array.isArray(value) ? value[0] : value;

  return typeof id === 'string' && /^[A-Za-z0-9]{32}$/.test(id) ? id : null;
}

/**
 * Hand the browser back to the API to finish the portal sign-in. The API
 * route only ever leads to its own /oauth/authorize, so this cannot be
 * pointed anywhere else.
 */
export function resumeSso(id: string): void {
  window.location.assign(`${BACKEND_URL}/oauth/resume/${id}`);
}

/** Survives the round trip through Google sign-in. */
const SSO_STORAGE_KEY = 'crm.sso-intent';

export function rememberSsoIntent(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(SSO_STORAGE_KEY, id);
    else sessionStorage.removeItem(SSO_STORAGE_KEY);
  } catch {
    // Storage blocked: Google sign-in then lands on the dashboard instead.
  }
}

export function takeRememberedSsoIntent(): string | null {
  try {
    const id = ssoIntent(sessionStorage.getItem(SSO_STORAGE_KEY));
    sessionStorage.removeItem(SSO_STORAGE_KEY);
    return id;
  } catch {
    return null;
  }
}
