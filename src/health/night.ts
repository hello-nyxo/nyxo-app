import { getCalendars } from 'expo-localization';

import { dayKey } from '@/lib/days';
import { deviceOffset, wall } from '@/lib/zone';

export type Stage = 'awake' | 'rem' | 'core' | 'deep' | 'asleep' | 'inBed';

/**
 * One stretch of a single stage, as reported by one source (app or device). Times are epoch ms;
 * `offset` is the UTC offset in minutes where it was recorded, when the source says.
 */
export type Segment = { stage: Stage; start: number; end: number; source: string; offset?: number };

/**
 * A hand correction to one session, keyed by the session's id. Corrections never touch Health;
 * they're applied on top of what Health reports, so removing one restores the recording.
 */
export type Correction = {
  /** Bedtime set by hand. Earlier than recorded counts as asleep; later trims the session. */
  start?: number;
  /** Wake time set by hand, same rules. */
  end?: number;
  /** Stretches marked awake. */
  awake?: [number, number][];
  /** Join this session with the next one, such as a night split by a long waking. */
  merge?: boolean;
  /** Split this session into two or more at these times. */
  split?: number[];
  /** Override nap / night detection. */
  kind?: 'night' | 'nap';
};
export type Corrections = Readonly<Record<string, Correction>>;

export type Night = {
  /** Start of the recorded session in epoch ms (plus `@<time>` for split parts); stable across corrections. */
  id: string;
  kind: 'night' | 'nap';
  start: number;
  end: number;
  /** Time asleep in ms (time in bed when the source only records that). */
  asleep: number;
  segments: Segment[];
  /** The device or app the night's data came from. */
  source: string;
  /** UTC offset in minutes where it was slept; its times and days read in this zone. */
  offset: number;
  /** Whether a correction changed this session. */
  edited: boolean;
  /** Heart rate while asleep, bpm. */
  hr?: { avg: number; min: number };
  /** Heart rate variability measured that night, ms. */
  hrv?: number;
  /** Resting heart rate the morning after, bpm. */
  resting?: number;
  /** Steps on the day before the night. */
  steps?: number;
  /** Breaths per minute while asleep. */
  respiratory?: number;
  /** Blood oxygen while asleep, %. */
  spo2?: number;
  /** Wrist or skin temperature, °C from your median night. */
  temperature?: number;
  /** Apple Watch breathing disturbances, per hour. */
  disturbances?: number;
};

/** The calendar day a night belongs to: the evening it started (a 1 AM bedtime counts as the day before). */
export const bedDay = (n: Night) => dayKey(wall(n.start - 6 * 3600 * 1000, n.offset));
/** The morning the night ended. */
export const wakeDay = (n: Night) => dayKey(wall(n.end, n.offset));

const H = 3600 * 1000;
const SLEEP: Stage[] = ['asleep', 'core', 'deep', 'rem'];
const GAP = 3 * H;
const length = (s: Segment) => s.end - s.start;
const MANUAL = 'manual';

/** Removes [from, to) from a set of segments, cutting the ones that cross it. */
function cut(segments: Segment[], from: number, to: number): Segment[] {
  return segments.flatMap((s) => {
    if (s.end <= from || s.start >= to) return [s];
    return [
      ...(s.start < from ? [{ ...s, end: from }] : []),
      ...(s.end > to ? [{ ...s, start: to }] : []),
    ];
  });
}

type Session = { id: string; segments: Segment[] };

/** Raw segments into sessions: anything closer than three hours is one session. Oldest first. */
function sessions(segments: Segment[]): Session[] {
  const sorted = [...segments].sort((a, b) => a.start - b.start);
  const out: Session[] = [];
  let end = -Infinity;
  for (const segment of sorted) {
    if (segment.start - end > GAP) out.push({ id: String(segment.start), segments: [] });
    out[out.length - 1].segments.push(segment);
    end = Math.max(end, segment.end);
  }
  return out;
}

function mergeAndSplit(list: Session[], corrections: Corrections): Session[] {
  const merged: Session[] = [];
  for (let i = 0; i < list.length; i++) {
    const session = { ...list[i] };
    while (corrections[session.id]?.merge && i + 1 < list.length) {
      session.segments = [...session.segments, ...list[++i].segments];
    }
    merged.push(session);
  }
  return merged.flatMap((session) => {
    const at = [...(corrections[session.id]?.split ?? [])].sort((a, b) => a - b);
    if (!at.length) return [session];
    const bounds = [-Infinity, ...at, Infinity];
    return bounds.slice(0, -1).flatMap((from, i) => {
      const to = bounds[i + 1];
      const part = session.segments.flatMap((s) =>
        s.end <= from || s.start >= to ? [] : [{ ...s, start: Math.max(s.start, from), end: Math.min(s.end, to) }],
      );
      return part.length ? [{ id: i === 0 ? session.id : `${session.id}@${from}`, segments: part }] : [];
    });
  });
}

/** Short daytime sleep is a nap: under 3 hours asleep, centered between 9:00 and 20:00. */
function detectKind(start: number, end: number, asleep: number, offset: number): Night['kind'] {
  const mid = wall((start + end) / 2, offset).getHours();
  return asleep < 3 * H && mid >= 9 && mid < 20 ? 'nap' : 'night';
}

function toNight(session: Session, correction: Correction = {}): Night {
  const score = new Map<string, number>();
  for (const s of session.segments) {
    // Stage data outranks plain time in bed.
    const weight = s.stage === 'inBed' ? 1 : 1000;
    score.set(s.source, (score.get(s.source) ?? 0) + length(s) * weight);
  }
  const source = [...score].sort((a, b) => b[1] - a[1])[0][0];
  const own = session.segments.filter((s) => s.source === source);
  const staged = own.filter((s) => s.stage !== 'inBed');
  let segments = staged.length ? staged : own;

  // Hand corrections: bounds first, then awake stretches on top.
  const recordedStart = Math.min(...segments.map((s) => s.start));
  const recordedEnd = Math.max(...segments.map((s) => s.end));
  const { start: bed, end: wake } = correction;
  if (bed !== undefined) {
    segments = cut(segments, -Infinity, bed);
    if (bed < recordedStart) segments.unshift({ stage: 'asleep', start: bed, end: recordedStart, source: MANUAL });
  }
  if (wake !== undefined) {
    segments = cut(segments, wake, Infinity);
    if (wake > recordedEnd) segments.push({ stage: 'asleep', start: recordedEnd, end: wake, source: MANUAL });
  }
  for (const [from, to] of correction.awake ?? []) {
    segments = [...cut(segments, from, to), { stage: 'awake' as const, start: from, end: to, source: MANUAL }];
  }
  segments.sort((a, b) => a.start - b.start);

  const start = bed ?? Math.min(...segments.map((s) => s.start));
  const end = wake ?? Math.max(...segments.map((s) => s.end));
  segments = segments.filter((s) => s.end > start && s.start < end);
  const offset = own.find((s) => s.offset !== undefined)?.offset ?? deviceOffset(start);
  const counted = segments.some((s) => s.stage !== 'inBed') ? segments.filter((s) => SLEEP.includes(s.stage)) : segments;
  const asleep = counted.reduce((sum, s) => sum + length(s), 0);

  return {
    id: session.id,
    kind: correction.kind ?? detectKind(start, end, asleep, offset),
    start,
    end,
    asleep,
    segments,
    source,
    offset,
    edited: Object.keys(correction).length > 0,
  };
}

/**
 * Groups raw segments into sleep sessions, newest first, with hand corrections applied.
 * When several sources (say iPhone and Apple Watch) record the same session, the one with
 * the most detail wins. Includes naps; see `kind`.
 */
export function toNights(segments: Segment[], corrections: Corrections = {}): Night[] {
  return mergeAndSplit(sessions(segments), corrections)
    .map((s) => toNight(s, corrections[s.id]))
    .filter((n) => n.end > n.start)
    .reverse();
}

/** Total time per stage in ms. */
export function totals(night: Night): Partial<Record<Stage, number>> {
  const result: Partial<Record<Stage, number>> = {};
  for (const s of night.segments) result[s.stage] = (result[s.stage] ?? 0) + length(s);
  return result;
}

export function duration(ms: number): string {
  const minutes = Math.round(ms / 60000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

// Formatting. With `offset`, times read in that zone (a night's own) instead of the device's.

export function day(ms: number, offset?: number): string {
  return wall(ms, offset).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

export function shortDay(ms: number, offset?: number): string {
  return wall(ms, offset).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

// 12 or 24 hours: the device's setting (which `toLocaleTimeString` alone doesn't follow) unless
// changed in Profile (`src/settings.ts`).
const device24 = getCalendars()[0]?.uses24hourClock;
let hour12 = device24 == null ? undefined : !device24;
export const setHour12 = (twelve: boolean | undefined) => {
  hour12 = twelve ?? (device24 == null ? undefined : !device24);
};
/** Whether times read on a 12-hour clock. */
export const twelveHour = () => hour12 ?? /[ap]m/i.test(new Date(2026, 0, 1, 15).toLocaleTimeString());

export function time(ms: number, offset?: number): string {
  return wall(ms, offset).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12 });
}
