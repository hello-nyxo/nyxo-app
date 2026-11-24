import type { Segment } from './night';
import type { Sample } from './sample-data';

export type Access = 'unavailable' | 'needed' | 'granted';

/** Daily totals and averages. Any field can be missing when there is no data or no permission. */
export type Day = {
  /** Local `YYYY-MM-DD`. */
  day: string;
  steps?: number;
  /** Active energy, kcal. */
  energy?: number;
  /** Resting heart rate, bpm. */
  resting?: number;
  /** Heart rate variability, ms (SDNN on iOS, RMSSD on Android). */
  hrv?: number;
  /** Caffeine logged from 14:00 on, mg. */
  caffeineLate?: number;
  /** Alcoholic drinks logged. iOS only. */
  alcohol?: number;
  /** Time in daylight, minutes. iOS with Apple Watch only. */
  daylight?: number;
  /** Workout time, minutes. */
  workout?: number;
  /** Mindful minutes. */
  mindful?: number;
};

export type Point = { time: number; value: number };

/**
 * Overnight measurements: breaths per minute, blood oxygen %, wrist or skin temperature (°C on
 * Apple Health, change from baseline on Health Connect) and Apple Watch's breathing disturbances
 * per hour. Points oldest first; nights take the ones recorded while asleep.
 */
export type Vital = 'respiratory' | 'spo2' | 'temperature' | 'disturbances';
export type Vitals = Partial<Record<Vital, Point[]>>;

/** What each platform (Apple Health, Health Connect) implements in `source.<platform>.ts`. */
export type HealthSource = {
  name: string;
  access(): Promise<Access>;
  connect(): Promise<Access>;
  sleep(since: Date): Promise<Segment[]>;
  days(since: Date): Promise<Day[]>;
  /** Average and lowest heart rate in a window, or undefined without data. */
  heart(from: number, to: number): Promise<{ avg: number; min: number } | undefined>;
  /** Heart rate samples in a window, for drawing a night's curve. */
  heartSamples(from: number, to: number): Promise<Point[]>;
  vitals(since: Date): Promise<Vitals>;
  /** Opens the health store's own app or settings, where sources and permissions are managed. */
  manage(): void;
  /** Development builds only: writes the generated sample data. */
  write(sample: Sample): Promise<void>;
};
