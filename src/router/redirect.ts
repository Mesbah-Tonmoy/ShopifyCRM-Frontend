import type { LocationQueryValue, RouteLocationRaw } from 'vue-router';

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
