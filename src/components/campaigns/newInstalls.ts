import type { Tone } from '@/lib/tones';
import type { CampaignAudience, NewInstallSettings, SendStatus, SentVersion } from '@/services/campaignService';
import { formatDate } from '@/utils/date';
import { browserTimezone, toLocalValue } from '@/utils/timezone';
import { plural } from './campaignMeta';

export const MAX_DELAY = 90;

/** "2026-12-17", days from today, on the viewer's calendar. */
export const dayFromNow = (days = 0): string => toLocalValue(new Date(Date.now() + days * 86_400_000)).slice(0, 10);

/** What turning it on starts with. */
export const defaultNewInstalls = (): NewInstallSettings => ({ delay: 1, unit: 'days', stop_on: null, timezone: browserTimezone });

/** Nothing that could be saved yet: a field is empty or out of range. */
export const newInstallsIncomplete = ({ delay, stop_on }: NewInstallSettings): boolean =>
  !Number.isInteger(delay) || delay < 0 || delay > MAX_DELAY || stop_on === '';

/** Why it cannot be turned on like this, or null when it can. The server has the same rules. */
export const newInstallsProblem = (settings: NewInstallSettings): string | null => {
  if (settings.stop_on === '') return 'Pick the last day.';
  if (newInstallsIncomplete(settings)) return `Enter how long to wait, from 0 to ${MAX_DELAY}.`;
  return settings.stop_on && settings.stop_on < toLocalValue(new Date(), settings.timezone).slice(0, 10) ? 'Pick today or a later day.' : null;
};

/** "1 day after installing". */
export const afterInstalling = ({ delay, unit }: NewInstallSettings): string =>
  delay ? `${plural(delay, unit.slice(0, -1))} after installing` : 'as soon as it installs';

/** A day, read as a day and not as a moment. */
export const formatDay = (day: string): string => formatDate(`${day}T00:00`);

/** ", until 31 Jan 2027", or nothing. */
export const untilText = ({ stop_on }: NewInstallSettings): string => (stop_on ? `, until ${formatDay(stop_on)}` : '');

/** An end date in the audience leaves few new stores, or none. */
export const audienceEndWarning = (audience: CampaignAudience | undefined): string | null => {
  const last = audience?.installed_to;
  if (!last) return null;
  return last > dayFromNow()
    ? `The audience has an "Installed to" date, so only stores that install by ${formatDay(last)} can match it.`
    : 'The audience has an "Installed to" date, so no new store can match it.';
};

/** "As first sent" / "Edited 17 Dec 2026". */
export const versionLabel = (version: SentVersion | undefined): string =>
  version?.edited ? `Edited ${formatDate(version.at)}` : 'As first sent';

export const SEND_STATUS: Record<SendStatus, { label: string; tone: Tone }> = {
  preparing: { label: 'Preparing', tone: 'info' },
  sending: { label: 'Sending', tone: 'info' },
  paused: { label: 'Paused', tone: 'warning' },
  completed: { label: 'Sent', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  failed: { label: 'Failed', tone: 'danger' },
  active: { label: 'On', tone: 'success' },
  off: { label: 'Off', tone: 'neutral' },
};
