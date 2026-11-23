import { formatDistanceToNow } from 'date-fns';

/**
 * Day-month-year in the viewer's locale, which is how every board and admin
 * surface shows a date.
 *
 * `fallback` covers a missing value: the board leaves the slot empty, the admin
 * tables draw a dash.
 */
export const formatDate = (value?: string | null, fallback = ''): string =>
    value
        ? new Date(value).toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          })
        : fallback;

/** Date and time in the viewer's locale: "16 Nov 2026, 14:05". */
export const formatDateTime = (value?: string | null, fallback = ''): string =>
    value
        ? new Date(value).toLocaleString(undefined, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : fallback;

/** "5 minutes ago", "in 2 days". */
export const formatRelative = (value?: string | null, fallback = ''): string =>
    value ? formatDistanceToNow(new Date(value), { addSuffix: true }) : fallback;
