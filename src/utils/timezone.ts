import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Wall-clock times and IANA time zones. A "local" value is what a
 * datetime-local input gives, "2026-12-18T09:00": a clock reading, which only
 * becomes a moment together with a zone.
 */

/** The viewer's zone, e.g. "Asia/Dhaka". */
export const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** The moment at which clocks in `zone` show `local`. */
export const momentIn = (local: string, zone: string): Date => dayjs.tz(local, zone).toDate();

/** A moment as a clock in `zone` shows it, for a datetime-local input. */
export const toLocalValue = (date: Date, zone = browserTimezone): string => dayjs(date).tz(zone).format('YYYY-MM-DDTHH:mm');

/** "18 Dec 2026, 09:00" from a clock reading, in the viewer's date style. */
export const formatLocal = (local: string): string =>
  new Date(`${local}:00Z`).toLocaleString(undefined, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** "America/New_York" → "New York". */
export const zoneCity = (zone: string): string => zone.split('/').pop()!.replace(/_/g, ' ');

/** "UTC+5:30", at that moment: it moves with daylight saving. */
const zoneOffset = (zone: string, at: Date): string => {
  const minutes = dayjs(at).tz(zone).utcOffset();
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  return `UTC${minutes < 0 ? '−' : '+'}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
};

// One or two well-known places for each common offset.
const COMMON_ZONES = [
  'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/Mexico_City',
  'America/New_York', 'America/Toronto', 'America/Bogota', 'America/Halifax', 'America/Santiago', 'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires', 'UTC', 'Europe/London', 'Africa/Lagos', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid',
  'Europe/Athens', 'Africa/Cairo', 'Africa/Johannesburg', 'Asia/Jerusalem', 'Europe/Istanbul', 'Asia/Riyadh', 'Asia/Dubai',
  'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Singapore',
  'Asia/Hong_Kong', 'Australia/Perth', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Auckland',
];

/**
 * Zones for a select: the viewer's own first, then common ones from west to
 * east. `current` is added when it is none of those.
 */
export const zoneOptions = (current?: string | null, at = new Date()): { value: string; label: string }[] => {
  const label = (zone: string) => (zone === 'UTC' ? 'UTC' : `${zoneCity(zone)} (${zoneOffset(zone, at)})`);
  const others = [...new Set([...COMMON_ZONES, ...(current ? [current] : [])])]
    .filter((zone) => zone !== browserTimezone)
    .map((zone) => ({ zone, offset: dayjs(at).tz(zone).utcOffset() }))
    .sort((a, b) => a.offset - b.offset || zoneCity(a.zone).localeCompare(zoneCity(b.zone)));

  return [
    { value: browserTimezone, label: `${label(browserTimezone)}, your time zone` },
    ...others.map(({ zone }) => ({ value: zone, label: label(zone) })),
  ];
};
