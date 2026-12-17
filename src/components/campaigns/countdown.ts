import type { EmailDesign } from '@/composables/useEmailDesign';
import type { CountdownConfig, CountdownUnit, SendTiming } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import { toast } from '@/utils/toast';
import { browserTimezone, momentIn, toLocalValue } from '@/utils/timezone';
import { dayFromNow } from './newInstalls';

type Spacing = CountdownConfig['spacing'];

export const COUNTDOWN_UNITS: { value: CountdownUnit; label: string }[] = [
  { value: 'days', label: 'Days' },
  { value: 'hours', label: 'Hours' },
  { value: 'minutes', label: 'Minutes' },
  { value: 'seconds', label: 'Seconds' },
];

export const COUNTDOWN_SPACING: { key: keyof Spacing; label: string; max: number }[] = [
  { key: 'above', label: 'Above the countdown', max: 60 },
  { key: 'below', label: 'Below the countdown', max: 60 },
  { key: 'inside', label: 'Inside the box', max: 36 },
  { key: 'between', label: 'Between the numbers', max: 28 },
  { key: 'text', label: 'Above the date text', max: 36 },
];

export const SPACING_PRESETS: { label: string; spacing: Spacing }[] = [
  { label: 'Compact', spacing: { above: 4, below: 14, inside: 12, between: 4, text: 8 } },
  { label: 'Standard', spacing: { above: 8, below: 28, inside: 18, between: 8, text: 12 } },
  { label: 'Roomy', spacing: { above: 24, below: 44, inside: 28, between: 18, text: 18 } },
];

export const COUNTDOWN_TEXT = 'Ends {date} at {time} ({zone})';

/** Mirrors Countdown::DEFAULTS, ending a week from today. */
export const defaultCountdown = (): CountdownConfig => ({
  date: dayFromNow(7),
  time: '23:59',
  mode: 'same',
  timezone: browserTimezone,
  units: COUNTDOWN_UNITS.map(({ value }) => value),
  background: '#10241d',
  numbers: '#ffffff',
  labels: '#b9d3c8',
  text_colour: '#5b6670',
  after: 'message',
  message: 'This offer has ended',
  text: COUNTDOWN_TEXT,
  spacing: { ...SPACING_PRESETS[1]!.spacing },
});

/** Why it cannot be saved like this, or null when it can. */
export const countdownProblem = ({ date, time, timezone, after, message }: CountdownConfig): string | null => {
  if (!date || !time) return 'Pick the day and time it ends.';
  if (momentIn(`${date}T${time}`, timezone).getTime() <= Date.now()) return 'That moment has passed. Pick a later one.';
  return after === 'message' && !message.trim() ? 'Write what to show after it ends.' : null;
};

/** What a countdown is in the HTML; the server draws the image there. */
export const countdownMark = (id: string): string => `<div data-countdown="${id}"></div>`;

const MARK = /<div\b[^>]*\bdata-countdown="([a-z0-9]{16})"[^>]*>\s*<\/div>/i;

/** The first one in the HTML. */
export const findCountdown = (html: string): { id: string; mark: string } | null => {
  const match = html.match(MARK);
  return match ? { id: match[1]!, mark: match[0] } : null;
};

/** What CountdownDialog does with the answer. It stays open while a task gives false. */
export interface CountdownTasks {
  save: (config: CountdownConfig) => Promise<boolean>;
  remove?: () => Promise<boolean>;
}
export interface CountdownEditor {
  edit: (config: CountdownConfig | null, tasks: CountdownTasks) => void;
}

/** Change the design's countdown (the first, or the one with this id), or add one. */
export const editDesignCountdown = (editor: CountdownEditor | null, design: EmailDesign, id?: string) => {
  const current = design.state.countdowns.find((countdown) => !id || countdown.id === id) ?? null;
  const done = (saved: boolean, message: string) => {
    if (saved) toast.success(message);
    return saved;
  };

  editor?.edit(current?.config ?? null, {
    save: async (config) => done(await design.placeCountdown(config, current?.id), current ? 'Countdown updated' : 'Countdown added'),
    remove: current
      ? async () => {
          const html = (design.state.html ?? '').replace(countdownMark(current.id), '');
          return done(await design.save(html, 'Countdown removed'), 'Countdown removed');
        }
      : undefined,
  });
};

/** A countdown that is over before the email arrives, or null when it is not. */
export const countdownTooEarly = (endsAt: string | undefined, timing?: SendTiming): string | null => {
  if (!endsAt) return null;
  const local = timing && timing.send_mode !== 'now' ? timing.local_send_at : null;
  const goesOut = local ? momentIn(local, timing!.schedule_timezone).getTime() : Date.now();
  if (!(new Date(endsAt).getTime() <= goesOut)) return null;
  return local
    ? `The countdown ends ${formatDateTime(endsAt)}, before this email goes out. Pick an earlier time, or a later end in Content.`
    : `The countdown in this email ended ${formatDateTime(endsAt)}. Pick a later end in Content.`;
};

/**
 * The last day on which every store still gets the email before its countdown
 * is over. Null when today is too late already.
 */
export const lastOfferDay = (endsAt: string): string | null => {
  const day = toLocalValue(new Date(new Date(endsAt).getTime() - 86_400_000 + 60_000)).slice(0, 10);
  return day >= dayFromNow() ? day : null;
};
