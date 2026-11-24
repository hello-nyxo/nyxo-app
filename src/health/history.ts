// Sleep over a range: each night for 30 days, weekly averages for 90 days, monthly for a year.
import { addDays, dayKey, startOf } from '@/lib/days';

import { bedDay, shortDay, type Night } from './night';

export type Range = 30 | 90 | 365;
export const RANGES: { value: Range; label: string }[] = [
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
  { value: 365, label: 'Year' },
];

/** One bar: a night, or the average of a week or month (`asleep` is missing when nothing was recorded). */
export type Bar = { key: string; label: string; asleep?: number; nights: Night[] };

const DAY = 24 * 3600 * 1000;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
const asleep = (nights: Night[]) => avg(nights.map((n) => n.asleep));

/** Monday of the week a day key falls in. */
const monday = (key: string) => addDays(key, -((startOf(key).getDay() + 6) % 7));
const month = (key: string) => key.slice(0, 7);

function slots(keys: string[], label: (key: string) => string, of: (n: Night) => string, nights: Night[]): Bar[] {
  return keys.map((key) => {
    const inSlot = nights.filter((n) => of(n) === key);
    return { key, label: label(key), asleep: asleep(inSlot), nights: inSlot };
  });
}

/**
 * `nights` newest first. Bars oldest first, the average over the range, and its change from the
 * range before it (when there's data for both).
 */
export function history(nights: Night[], range: Range, now = Date.now()) {
  const since = now - range * DAY;
  const current = nights.filter((n) => n.end > since);
  const before = nights.filter((n) => n.end > since - range * DAY && n.end <= since);
  const average = asleep(current);
  const previous = asleep(before);
  const change = average !== undefined && previous !== undefined && before.length >= Math.min(7, range / 4) ? average - previous : undefined;

  let bars: Bar[];
  if (range === 30) {
    bars = [...current].reverse().map((n) => ({ key: n.id, label: shortDay(n.end, n.offset), asleep: n.asleep, nights: [n] }));
  } else if (range === 90) {
    const last = monday(dayKey(now - 6 * 3600 * 1000)); // this week, by the same evening rule as bedDay
    const weeks = Array.from({ length: 13 }, (_, i) => addDays(last, (i - 12) * 7));
    const short = (key: string) => startOf(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    bars = slots(weeks, (w) => `${short(w)} – ${short(addDays(w, 6))}`, (n) => monday(bedDay(n)), current);
  } else {
    const end = new Date(now);
    const months = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(end.getFullYear(), end.getMonth() - 11 + i, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
    const name = (key: string) => startOf(`${key}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    bars = slots(months, name, (n) => month(bedDay(n)), current);
  }
  return { bars, average, change, nights: current };
}
