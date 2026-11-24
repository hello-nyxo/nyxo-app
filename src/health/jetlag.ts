// Jet lag. After a flight the body clock stays in the zone you came from and follows the new
// one at about an hour a day flying east, an hour and a half flying west. Until it arrives,
// today's plan in local time: when to sleep, and when light helps or holds you back.
import { startOf, today } from '@/lib/days';
import { deviceOffset, shortest, wall } from '@/lib/zone';

import type { Night } from './night';

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;

export type JetLag = {
  /** Minutes the clock moved, positive flying east. */
  shift: number;
  /** Today's day in the new zone (1 = arrival) and how many days the body clock needs. */
  day: number;
  days: number;
  /** Tonight's bedtime and the wake-up after it, epoch ms. */
  bed: number;
  wake: number;
  /** Today's window when light moves the body clock the right way, and when it moves it back. */
  light: [number, number];
  dark: [number, number];
};

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const near = (a: number, b: number) => Math.abs(shortest(a - b)) <= 60;
const minutes = (ms: number, offset: number) => {
  const d = wall(ms, offset);
  return d.getHours() * 60 + d.getMinutes();
};

/**
 * The jet lag plan for today, or nothing when the device is in the zone you've been sleeping in
 * (or one at most an hour away, like a daylight saving change). `nights` newest first, no naps.
 */
export function jetLag(nights: Night[], now = Date.now(), offset = deviceOffset(now)): JetLag | undefined {
  let here = 0;
  while (here < nights.length && near(nights[here].offset, offset)) here++;
  const last = nights[here];
  if (!last || now - last.end > (here + 2) * DAY) return undefined;
  const shift = shortest(offset - last.offset);
  if (Math.abs(shift) < 120) return undefined;

  const rate = shift > 0 ? 60 : 90;
  const days = Math.ceil(Math.abs(shift) / rate);
  const day = here + 1;
  if (day > days) return undefined;
  /** How far the body clock still is behind the local one on day `d`, in minutes. */
  const behind = (d: number) => shift - Math.sign(shift) * Math.min(Math.abs(shift), rate * (d - 1));

  // Your usual night at home, on the home clock: bedtime as minutes after midnight (12:00–36:00).
  const home = nights.slice(here, here + 14).filter((n) => near(n.offset, last.offset));
  const bedtime = avg(home.map((n) => ((minutes(n.start, n.offset) + 720) % 1440) + 720));
  const length = avg(home.map((n) => n.end - n.start));
  const midnight = startOf(today(new Date(now))).getTime();
  const at = (m: number) => midnight + m * MIN;

  // Tonight: your usual bedtime on the local clock, but within three hours of the body's.
  const tonight = behind(day + 1);
  const bed = at(bedtime + Math.min(Math.max(0, tonight - 180), tonight + 180));

  // The body clock's low point, two hours before its usual wake-up. Light after it moves the
  // clock earlier (what flying east needs), light before it moves the clock later.
  const low = (((bedtime + length / MIN - 120 + behind(day)) % 1440) + 1440) % 1440;
  const after: [number, number] = [at(low), at(low + 180)];
  const before: [number, number] = [at(low - 180), at(low)];

  return { shift, day, days, bed, wake: bed + length, light: shift > 0 ? after : before, dark: shift > 0 ? before : after };
}
