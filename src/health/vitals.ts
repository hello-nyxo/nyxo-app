// Overnight vitals per night, each read against your own normal. Never a diagnosis.
import type { Night } from './night';
import type { Point, Vital, Vitals } from './types';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : undefined;
};

/** Index of the first point at or after `time` (points oldest first). */
function from(points: Point[], time: number) {
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].time < time) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The average of the points recorded between bedtime and wake-up. */
function during(points: Point[] | undefined, n: Night) {
  if (!points?.length) return undefined;
  const out: number[] = [];
  for (let i = from(points, n.start); i < points.length && points[i].time <= n.end; i++) out.push(points[i].value);
  return avg(out);
}

const round = (v: number | undefined, digits: number) => (v === undefined ? undefined : Math.round(v * 10 ** digits) / 10 ** digits);

/**
 * Adds each night's vitals. Temperature becomes the change from your median night, the way
 * Apple Health shows wrist temperature, so Apple's absolute °C and Health Connect's deltas read alike.
 */
export function withVitals(nights: Night[], vitals: Vitals): Night[] {
  const sorted = Object.fromEntries(Object.entries(vitals).map(([k, v]) => [k, [...(v ?? [])].sort((a, b) => a.time - b.time)])) as Vitals;
  const read = (key: Vital, n: Night) => during(sorted[key], n);
  const temperatures = nights.map((n) => read('temperature', n));
  const baseline = median(temperatures.flatMap((t) => (t === undefined ? [] : [t])));
  return nights.map((n, i) => {
    const t = temperatures[i];
    return {
      ...n,
      respiratory: round(read('respiratory', n), 1),
      spo2: round(read('spo2', n), 0),
      temperature: t === undefined || baseline === undefined ? undefined : round(t - baseline, 2),
      disturbances: round(read('disturbances', n), 1),
    };
  });
}
