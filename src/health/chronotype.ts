// Chronotype from the nights themselves, as the Munich ChronoType Questionnaire measures it:
// mid-sleep on free days, corrected for the extra sleep you catch up on then. No questions asked.
import { wall } from '@/lib/zone';

import type { Night } from './night';

const H = 3600 * 1000;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
/** Hours after noon, so a night's midpoint (usually 1–7) never wraps around midnight. */
const afterNoon = (ms: number, offset: number) => {
  const d = wall(ms, offset);
  return (d.getHours() + d.getMinutes() / 60 - 12 + 24) % 24;
};
/** Free days, as in `recommend.ts`: nights that end on a Saturday or Sunday. */
const free = (n: Night) => [0, 6].includes(wall(n.end, n.offset).getDay());

/** Plain names for the three types. */
export const KIND_NAME = { early: 'Early bird', intermediate: 'In between', late: 'Night owl' } as const;

export type Chronotype = {
  kind: 'early' | 'intermediate' | 'late';
  /** Corrected mid-sleep on free days, hours after noon (16 is 4:00). */
  midsleep: number;
  /** The hour-long windows your body clock makes easiest for falling asleep and waking, hours after noon. */
  bedtime: [number, number];
  wake: [number, number];
};

/** Needs two free nights and three others among the latest 60. `nights` newest first, no naps. */
export function chronotype(nights: Night[]): Chronotype | undefined {
  const recent = nights.slice(0, 60);
  const off = recent.filter(free);
  const on = recent.filter((n) => !free(n));
  if (off.length < 2 || on.length < 3) return undefined;

  const mid = (n: Night) => afterNoon((n.start + n.end) / 2, n.offset);
  const sleepFree = avg(off.map((n) => n.asleep));
  const sleepWork = avg(on.map((n) => n.asleep));
  const week = (5 * sleepWork + 2 * sleepFree) / 7;
  // Catch-up sleep pushes the free-day midpoint later than the body clock; take half of it back.
  const midsleep = avg(off.map(mid)) - (sleepFree > sleepWork ? (sleepFree - week) / 2 / H : 0);

  // Your sleep need is close to what you sleep when nothing wakes you; between 7 and 9 hours.
  const need = Math.min(9, Math.max(7, sleepFree / H));
  const bed = midsleep - need / 2;
  const wake = midsleep + need / 2;
  return {
    kind: midsleep <= 15.5 ? 'early' : midsleep >= 17 ? 'late' : 'intermediate',
    midsleep,
    bedtime: [bed - 0.5, bed + 0.5],
    wake: [wake - 0.5, wake + 0.5],
  };
}

/** A clock time for hours after noon, as epoch ms on an arbitrary day, for `time()`. */
export const atHour = (hoursAfterNoon: number) => new Date(2026, 0, 1, 12).getTime() + hoursAfterNoon * H;
