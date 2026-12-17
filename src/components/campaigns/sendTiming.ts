import type { Campaign, SendMode, SendTiming } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import { browserTimezone, formatLocal, momentIn, toLocalValue, zoneCity } from '@/utils/timezone';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** The first place on earth to reach any clock time (UTC+14). */
const EARLIEST_ZONE = 'Pacific/Kiritimati';

/** What a new draft starts with. */
export const sendNowTiming = (): SendTiming => ({
  send_mode: 'now',
  local_send_at: null,
  schedule_timezone: browserTimezone,
  fallback_timezone: 'America/New_York',
});

/** Why this cannot be scheduled, or null when it can. The server has the same rules (SendTimes.php). */
export const timingProblem = ({ send_mode, local_send_at, schedule_timezone }: SendTiming): string | null => {
  if (send_mode === 'now') return null;
  if (!local_send_at) return 'Pick a date and time.';

  const at = momentIn(local_send_at, schedule_timezone).getTime();
  if (Number.isNaN(at)) return 'Pick a date and time.';
  if (at > Date.now() + 365 * DAY) return 'Pick a time within the next year.';

  if (send_mode === 'later') {
    return at < Date.now() + 2 * MINUTE ? 'That time has already passed there, or is too close. Pick one at least a couple of minutes from now.' : null;
  }
  if (at < Date.now() + DAY) return 'Pick a time at least 24 hours from now. In the eastern time zones it arrives up to a day before yours.';
  return momentIn(local_send_at, EARLIEST_ZONE).getTime() <= Date.now()
    ? 'It is already past that time in the easternmost time zones. Pick a later one.'
    : null;
};

/** The timing after picking a mode: the time is kept if it still works, else a sensible one. */
export const withMode = (timing: SendTiming, mode: SendMode): SendTiming => {
  const next: SendTiming = {
    ...timing,
    send_mode: mode,
    // By time zone, this is only whose clock the 24 hours are counted on.
    schedule_timezone: mode === 'timezones' ? browserTimezone : timing.schedule_timezone,
  };
  if (mode === 'now' || !timingProblem(next)) return next;

  const suggested = mode === 'later'
    ? toLocalValue(new Date(Date.now() + 75 * MINUTE), next.schedule_timezone).replace(/\d\d$/, '00')
    : toLocalValue(new Date(Date.now() + 2 * DAY)).replace(/T.*/, 'T09:00');
  return { ...next, local_send_at: suggested };
};

/** When it goes out, in words: "18 Dec 2026, 09:00, each store's local time". */
export const goesOutText = (timing: Pick<Campaign, 'send_mode' | 'local_send_at' | 'schedule_timezone'> & { scheduled_at?: string | null }): string => {
  const { send_mode, local_send_at: local, schedule_timezone: zone } = timing;
  if (send_mode === 'timezones' && local) return `${formatLocal(local)}, each store's local time`;

  const at = timing.scheduled_at ?? (local && zone ? momentIn(local, zone).toISOString() : null);
  if (!local || !zone || zone === browserTimezone) return formatDateTime(at);
  return `${formatLocal(local)} in ${zoneCity(zone)} (${formatDateTime(at)} your time)`;
};
