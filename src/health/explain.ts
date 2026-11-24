// What each number means, in one sentence, with the lesson that covers it and the user's own normal.
import { metrics } from '@/coaching/recommend';

import { atHour, chronotype } from './chronotype';
import { duration, time, totals, type Night } from './night';

export type MetricKey =
  | 'asleep'
  | 'efficiency'
  | 'hr'
  | 'hrv'
  | 'resting'
  | 'steps'
  | 'deep'
  | 'rem'
  | 'consistency'
  | 'jetlag'
  | 'respiratory'
  | 'spo2'
  | 'temperature'
  | 'disturbances'
  | 'window';

type Metric = {
  title: string;
  text: string;
  lesson: string;
  /** The night's value, for metrics measured per night. */
  value?: (n: Night) => number | undefined;
  /** For metrics of many nights at once (consistency, chronotype): the value from nights newest first. */
  summary?: (nights: Night[]) => number | undefined;
  format: (v: number) => string;
  /** For vitals: the smallest spread of "your normal" worth flagging outside of, in the metric's unit. */
  spread?: number;
};

const H = 3600 * 1000;
const TRACKERS = 'sleep-trackers-pt-1-what-you-should-know-about-sleep-data-and-sleep-tracking';
const percent = (v: number) => `${Math.round(v * 100)}%`;
const bpm = (v: number) => `${Math.round(v)} bpm`;

export const METRICS: Record<MetricKey, Metric> = {
  asleep: {
    title: 'Time asleep',
    text: 'Time actually asleep, not time in bed. Most adults need seven to nine hours.',
    lesson: 'do-you-sleep-enough',
    value: (n) => n.asleep,
    format: duration,
  },
  efficiency: {
    title: 'Efficiency',
    text: 'How much of your time in bed you spent asleep. Around 85% or more is typical.',
    lesson: 'sleep-quality',
    value: (n) => n.asleep / Math.max(n.end - n.start, 1),
    format: percent,
  },
  hr: {
    title: 'Heart rate',
    text: 'Your average heart rate while asleep. It drops when you are rested, and rises after alcohol, a late meal or when you are getting sick.',
    lesson: 'what-can-heart-rate-tell-about-your-sleep',
    value: (n) => n.hr?.avg,
    format: bpm,
  },
  hrv: {
    title: 'HRV',
    text: 'How much the time between heartbeats varies. Higher than your own normal usually means you have recovered well. Compare it only with yourself.',
    lesson: 'heart-rate-variability-hrv-is-the-hype-justified',
    value: (n) => n.hrv,
    format: (v) => `${Math.round(v)} ms`,
  },
  resting: {
    title: 'Resting heart rate',
    text: 'Your heart rate at rest the next day. A few beats above your normal can mean stress, illness or too little recovery.',
    lesson: 'what-can-heart-rate-tell-about-your-sleep',
    value: (n) => n.resting,
    format: bpm,
  },
  steps: {
    title: 'Steps',
    text: 'Steps on the day before the night. An active day builds the sleep pressure that helps you fall asleep.',
    lesson: 'exercise-and-sleep',
    value: (n) => n.steps,
    format: (v) => Math.round(v).toLocaleString(),
  },
  deep: {
    title: 'Deep sleep',
    text: 'The most restorative stage, mostly in the first half of the night.',
    lesson: 'sleep-stages-explained',
    value: (n) => totals(n).deep,
    format: duration,
  },
  rem: {
    title: 'REM sleep',
    text: 'The stage when most dreaming happens. Periods grow longer toward morning.',
    lesson: 'sleep-stages-explained',
    value: (n) => totals(n).rem,
    format: duration,
  },
  respiratory: {
    title: 'Breathing rate',
    text: 'Breaths per minute while you sleep. It stays steady for most people, so a change from your normal stands out.',
    lesson: TRACKERS,
    value: (n) => n.respiratory,
    format: (v) => `${v.toFixed(1)} /min`,
    spread: 0.5,
  },
  spo2: {
    title: 'Blood oxygen',
    text: 'How much of your blood carries oxygen while you sleep. Most people stay between 95% and 100%.',
    lesson: TRACKERS,
    value: (n) => n.spo2,
    format: (v) => `${Math.round(v)}%`,
    spread: 1,
  },
  temperature: {
    title: 'Wrist temperature',
    text: 'How far your temperature during sleep was from your usual night. Illness, alcohol, a warm room and the menstrual cycle all move it.',
    lesson: TRACKERS,
    value: (n) => n.temperature,
    format: (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}°C`,
    spread: 0.2,
  },
  disturbances: {
    title: 'Breathing disturbances',
    text: 'Brief pauses in breathing per hour of sleep, as Apple Watch counts them. If they stay high for weeks, mention it to your doctor.',
    lesson: TRACKERS,
    value: (n) => n.disturbances,
    format: (v) => `${v.toFixed(1)} /h`,
    spread: 1,
  },
  consistency: {
    title: 'Consistency',
    text: 'How much your bedtime moves from night to night. A steady bedtime keeps your internal clock on time.',
    lesson: 'internal-clock',
    summary: (nights) => metrics(nights)?.consistency,
    format: (v) => `±${duration(v * H)}`,
  },
  jetlag: {
    title: 'Social jet lag',
    text: 'How far your sleep shifts between weekdays and weekends. An hour or more feels like flying across time zones every week.',
    lesson: 'social-jet-lag',
    summary: (nights) => metrics(nights)?.jetlag,
    format: (v) => duration(v * H),
  },
  window: {
    title: 'Bedtime window',
    text: 'The hour your body clock makes falling asleep easiest, found from when you sleep on free days. A night owl\'s window is later, and that\'s fine.',
    lesson: 'recognize-your-bedtime-window',
    summary: (nights) => {
      const c = chronotype(nights);
      return c && (c.bedtime[0] + c.bedtime[1]) / 2;
    },
    format: (v) => `${time(atHour(v - 0.5))}–${time(atHour(v + 0.5))}`,
  },
};

export const isMetric = (key: string): key is MetricKey => key in METRICS;

/** Every night's value over the last 30 nights (oldest first), and the middle half as "your normal". */
export function normal(key: MetricKey, nights: Night[]) {
  const read = METRICS[key].value;
  if (!read) return undefined;
  const values = nights
    .slice(0, 30)
    .reverse()
    .flatMap((n) => {
      const v = read(n);
      return v === undefined ? [] : [{ night: n, value: v }];
    });
  if (values.length < 5) return undefined;
  const sorted = values.map((v) => v.value).sort((a, b) => a - b);
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return { values, low: q(0.25), high: q(0.75), min: sorted[0], max: sorted[sorted.length - 1] };
}

/** The metric's mean over the latest `count` nights that have it. */
export function average(key: MetricKey, nights: Night[], count: number) {
  const read = METRICS[key].value;
  const values = read ? nights.slice(0, count).flatMap((n) => read(n) ?? []) : [];
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined;
}

/**
 * Whether a vital is far outside your own normal: beyond one and a half times the spread of your
 * middle half (a standard outlier fence), never less than the metric's `spread`.
 */
export function unusual(key: MetricKey, value: number | undefined, nights: Night[]) {
  const spread = METRICS[key].spread;
  const range = normal(key, nights);
  if (value === undefined || spread === undefined || !range) return false;
  const fence = 1.5 * Math.max(range.high - range.low, spread);
  return value < range.low - fence || value > range.high + fence;
}
