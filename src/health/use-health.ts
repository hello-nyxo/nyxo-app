import Storage from 'expo-sqlite/kv-store';
import { useEffect, useSyncExternalStore } from 'react';

import { getCorrections, subscribeCorrections } from './corrections';
import { bedDay, toNights, wakeDay, type Night, type Segment } from './night';
import { sampleData, type Sample } from './sample-data';
import health from './source';
import { sources, type Source } from './sources';
import type { Access, Day, Vitals } from './types';
import { withVitals } from './vitals';
import { chronotype } from './chronotype';
import { setDayStart } from '@/lib/days';
import { subscribeSettings } from '@/settings';

type State = {
  access: Access | 'loading';
  /** Main sleep, newest first. Naps are kept apart so they never count against a night. */
  nights: Night[];
  naps: Night[];
  days: Day[];
  /** Apps and devices that recorded sleep. */
  sources: Source[];
  /** Showing sample nights ("Look around first") instead of the health store. */
  demo: boolean;
};

/** A year, for the longest Trends range. */
const DAYS = 366;
/** Nights that get heart numbers (one query each). */
const DETAILED = 30;
let state: State = { access: 'loading', nights: [], naps: [], days: [], sources: [], demo: false };
const empty = (access: Access) => ({ access, nights: [], naps: [], days: [], sources: [], demo: false });

// "Look around first": four months of sample nights held in memory, nothing written to Health.
const DEMO = 'health.demo';
let demo: Sample | undefined;
const makeDemo = () => sampleData([], new Date(), 120);
if (Storage.getItemSync(DEMO) === '1') demo = makeDemo();
let raw: { segments: Segment[]; days: Day[]; vitals: Vitals } = { segments: [], days: [], vitals: {} };
let started = false;
const listeners = new Set<() => void>();
/** Heart rate per time window, so re-applying a correction only asks Health for windows that changed. */
const hearts = new Map<string, Promise<{ avg: number; min: number } | undefined>>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

const heartFor = (n: Night) => {
  if (demo) {
    const values = demo.heart.filter((p) => p.time >= n.start && p.time <= n.end).map((p) => p.value);
    return Promise.resolve(values.length ? { avg: Math.round(values.reduce((a, b) => a + b, 0) / values.length), min: Math.min(...values) } : undefined);
  }
  const key = `${n.start}-${n.end}`;
  if (!hearts.has(key)) hearts.set(key, health.heart(n.start, n.end).catch(() => undefined));
  return hearts.get(key)!;
};

/** Builds nights from the last Health read plus the current corrections. */
async function build(access: Access) {
  const byDay = new Map(raw.days.map((d) => [d.day, d]));
  const all = toNights(raw.segments, getCorrections());
  const nights = all.filter((n) => n.kind === 'night');
  const hr = await Promise.all(nights.slice(0, DETAILED).map(heartFor));
  // The day turns over in the middle of your usual sleep (hours after noon → clock hour).
  const clock = chronotype(nights);
  setDayStart(clock ? (clock.midsleep + 12) % 24 : 0);
  set({
    access,
    demo: !!demo,
    days: raw.days,
    sources: sources(raw.segments, all),
    naps: all.filter((n) => n.kind === 'nap'),
    nights: withVitals(
      nights.map((n, i) => ({
        ...n,
        hr: hr[i],
        steps: byDay.get(bedDay(n))?.steps,
        hrv: byDay.get(wakeDay(n))?.hrv,
        resting: byDay.get(wakeDay(n))?.resting,
      })),
      raw.vitals,
    ),
  });
}

export async function refresh() {
  if (demo) {
    raw = { segments: demo.segments, days: demo.days, vitals: demo.vitals };
    return build('granted');
  }
  const access = await health.access();
  if (access !== 'granted') return set(empty(access));
  const since = new Date(Date.now() - DAYS * 24 * 3600 * 1000);
  const [segments, days, vitals] = await Promise.all([
    health.sleep(since),
    health.days(since).catch(() => []),
    health.vitals(since).catch(() => ({})),
  ]);
  raw = { segments, days, vitals };
  hearts.clear();
  await build(access);
}

// Times are formatted at render; a new clock format re-renders everything that shows them.
subscribeSettings(() => set({ ...state }));

subscribeCorrections(() => {
  if (state.access === 'granted') build('granted');
});

/** Connects the health store, leaving sample nights behind if they were showing. */
export async function connect() {
  await health.connect();
  demo = undefined;
  Storage.removeItemSync(DEMO);
  await refresh();
}

/** Shows sample nights until you connect. */
export async function enterDemo() {
  demo = makeDemo();
  Storage.setItemSync(DEMO, '1');
  await refresh();
}

/** Development builds only. */
export async function writeSample(sample: Sample) {
  await health.write(sample);
  await refresh();
}

export const heartSamples = (from: number, to: number) =>
  demo ? Promise.resolve(demo.heart.filter((p) => p.time >= from && p.time <= to)) : health.heartSamples(from, to);

/** Sleep, heart and activity from the platform health store, loaded once and shared by every screen. */
export function useHealth() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
  useEffect(() => {
    if (started) return;
    started = true;
    refresh().catch(() => set(empty('unavailable')));
  }, []);
  return current;
}

/** The session for an id, night or nap. */
export const findSession = (s: State, id: string) => s.nights.find((n) => n.id === id) ?? s.naps.find((n) => n.id === id);

export const healthName = health.name;
export const manageHealth = () => health.manage();
