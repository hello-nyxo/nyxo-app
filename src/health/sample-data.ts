// Generated health and habit history for development builds and simulators.
// Deterministic, and built so the effects are visible: more steps, daylight, workouts and
// the evening habit mean longer nights; late caffeine, alcohol and a late meal mean shorter
// nights, a higher sleeping heart rate and lower HRV.
import { addDays, dayKey, startOf } from '@/lib/days';

import type { Segment, Stage } from './night';
import type { Day, Point, Vital } from './types';

const MIN = 60 * 1000;
const H = 60 * MIN;

export type Sample = {
  segments: Segment[];
  /** Heart rate while asleep, every 10 minutes. */
  heart: Point[];
  days: Day[];
  /** Habit slug -> days it was done. */
  habits: Record<string, string[]>;
  /** Tag key -> days it was tagged. */
  tags: Record<string, string[]>;
  /** Logged events Health keeps as samples, for writing back. */
  events: { caffeine: Point[]; alcohol: Point[]; workouts: [number, number][]; mindful: [number, number][] };
  /** Overnight vitals: hourly breathing rate and blood oxygen, one wrist temperature and disturbance value per night. */
  vitals: Record<Vital, Point[]>;
};

/** Small seeded PRNG so the sample is the same every run. */
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/**
 * `nights` nights ending this morning. `habitSlugs` get a done-history on ~60% of days;
 * the first one (meant to be an evening habit) improves that night's sleep.
 */
export function sampleData(habitSlugs: string[], now = new Date(), nights = 30): Sample {
  const rand = random(42);
  const segments: Segment[] = [];
  const heart: Point[] = [];
  const days: Day[] = [];
  const habits: Record<string, string[]> = Object.fromEntries(habitSlugs.map((s) => [s, []]));
  const tags: Record<string, string[]> = { lateMeal: [], screens: [], stress: [] };
  const events: Sample['events'] = { caffeine: [], alcohol: [], workouts: [], mindful: [] };
  const vitals: Sample['vitals'] = { respiratory: [], spo2: [], temperature: [], disturbances: [] };
  // Its own sequence, so vitals don't shift the rest of the sample.
  const vrand = random(7);
  const last = addDays(dayKey(now), -1);

  for (let i = nights - 1; i >= 0; i--) {
    const day = addDays(last, -i);
    const at = (hours: number) => startOf(day).getTime() + hours * H;
    const steps = Math.round(3500 + rand() * 11000);
    const active = (steps - 8000) / 1000; // -4.5 … +6.5
    habitSlugs.forEach((slug, j) => {
      if (rand() < (j === 0 ? 0.6 : 0.55)) habits[slug].push(day);
    });
    const habit = habitSlugs.length > 0 && habits[habitSlugs[0]].includes(day) ? 1 : 0;

    // What happened during the day.
    const caffeine = rand() < 0.35 ? 1 : 0;
    const alcohol = rand() < 0.25 ? 1 : 0;
    const daylight = Math.round(10 + rand() * 80);
    const workout = rand() < 0.4 ? 1 : 0;
    const mindful = rand() < 0.3 ? 1 : 0;
    const lateMeal = rand() < 0.3 ? 1 : 0;
    const screens = rand() < 0.4 ? 1 : 0;
    const stress = rand() < 0.2 ? 1 : 0;
    if (caffeine) events.caffeine.push({ time: at(15.5), value: 95 });
    if (alcohol) events.alcohol.push({ time: at(20.5), value: 2 });
    if (workout) events.workouts.push([at(17.5), at(18.25)]);
    if (mindful) events.mindful.push([at(21.75), at(21.92)]);
    if (lateMeal) tags.lateMeal.push(day);
    if (screens) tags.screens.push(day);
    if (stress) tags.stress.push(day);
    const effect =
      0.06 * active + 0.45 * habit - 0.4 * caffeine - 0.25 * alcohol + (daylight >= 30 ? 0.15 : 0) + 0.15 * workout - 0.2 * lateMeal - 0.15 * screens - 0.2 * stress;

    // A short afternoon nap now and then.
    if (rand() < 0.12) {
      const nap = at(14 + rand());
      segments.push({ stage: 'core', start: nap, end: nap + (15 + rand() * 20) * MIN, source: 'Sample' });
    }

    // Bedtime 22:15–23:45, a little earlier on habit days.
    const bed = at(22.25 + rand() * 1.5 - habit * 0.3);
    const target = (6.4 + effect + (rand() - 0.5) * 0.6) * H;
    const deepBias = 0.12 + 0.01 * active + 0.03 * habit - 0.04 * alcohol;

    // Cycles fill the night up to its target length; the last one is cut short.
    const end = bed + target;
    let t = bed;
    const add = (stage: Stage, ms: number) => {
      const len = Math.min(ms, end - t);
      if (len <= 0) return;
      segments.push({ stage, start: t, end: t + len, source: 'Sample' });
      t += len;
    };
    add('awake', (8 + rand() * 14 + 15 * caffeine) * MIN);
    for (let c = 0; t < end; c++) {
      const deep = Math.max(4, (deepBias * 90 - c * 5) * (0.8 + rand() * 0.4)) * MIN;
      add('core', (28 + rand() * 12) * MIN);
      add('deep', deep);
      add('core', 14 * MIN);
      add('rem', (10 + c * 6 + rand() * 6) * MIN);
      if (rand() < 0.3 - habit * 0.15 + 0.15 * alcohol) add('awake', (2 + rand() * 6) * MIN);
    }

    // Heart rate drifts down through the night and rises before waking.
    const base = 58 - 0.35 * active - 3 * habit + 3 * alcohol + 1.5 * caffeine + 1.5 * lateMeal - 1 * workout + (rand() - 0.5) * 3;
    // Heart rate only for the latest month: it's what the app draws, and it keeps writing quick.
    for (let time = bed + 15 * MIN; i < 30 && time < t; time += 10 * MIN) {
      const p = (time - bed) / (t - bed);
      heart.push({ time, value: Math.round(base + 6 * (p - 0.45) ** 2 * 4 - 2 + (rand() - 0.5) * 3) });
    }

    // Vitals: steady, nudged by alcohol and stress, and the night before last warm (a cold coming on).
    const warm = i === 1 ? 1 : 0;
    for (let time = bed + 30 * MIN; time < t; time += H) {
      vitals.respiratory.push({ time, value: 14 + 0.6 * alcohol + 0.4 * stress + 2.2 * warm + (vrand() - 0.5) * 0.8 });
      vitals.spo2.push({ time, value: Math.min(100, 96.5 - 0.6 * alcohol - 1.5 * warm + (vrand() - 0.5) * 1.2) });
    }
    vitals.temperature.push({ time: (bed + t) / 2, value: 35.7 + 0.35 * alcohol + 1.1 * warm + (vrand() - 0.5) * 0.25 });
    vitals.disturbances.push({ time: (bed + t) / 2, value: Math.max(0, 2 + 1.5 * alcohol + (vrand() - 0.5) * 1.5) });

    days.push({
      day,
      steps,
      energy: Math.round(steps * 0.045 + 180 + rand() * 120),
      caffeineLate: caffeine ? 95 : undefined,
      alcohol: alcohol ? 2 : undefined,
      daylight,
      workout: workout ? 45 : undefined,
      mindful: mindful ? 10 : undefined,
    });
    const morning = dayKey(t);
    days.push({
      day: morning,
      resting: Math.round(base + 1),
      hrv: Math.round(44 + 1.4 * active + 7 * habit - 9 * alcohol - 3 * stress + 3 * mindful + (rand() - 0.5) * 10),
    });
  }

  // One row per day: merge activity and the next morning's heart numbers.
  const merged = new Map<string, Day>();
  for (const d of days) {
    const defined = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined));
    merged.set(d.day, { ...merged.get(d.day), ...defined } as Day);
  }
  return { segments, heart, days: [...merged.values()].sort((a, b) => a.day.localeCompare(b.day)), habits, tags, events, vitals };
}
