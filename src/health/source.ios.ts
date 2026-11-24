import {
  AuthorizationRequestStatus,
  CategoryValueSleepAnalysis,
  getRequestStatusForAuthorization,
  deleteObjects,
  isHealthDataAvailableAsync,
  queryCategorySamples,
  queryQuantitySamples,
  queryStatisticsCollectionForQuantity,
  queryStatisticsForQuantity,
  requestAuthorization,
  saveCategorySample,
  queryWorkoutSamples,
  saveQuantitySample,
  saveWorkoutSample,
  WorkoutActivityType,
  WorkoutTypeIdentifier,
} from '@kingstinct/react-native-healthkit';
import { getCalendars } from 'expo-localization';
import { Linking } from 'react-native';

import { dayKey, startOf } from '@/lib/days';
import { offsetIn } from '@/lib/zone';

import type { Stage } from './night';
import type { Sample } from './sample-data';
import type { Access, Day, HealthSource } from './types';

const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis' as const;
const HR = 'HKQuantityTypeIdentifierHeartRate' as const;
const RESTING = 'HKQuantityTypeIdentifierRestingHeartRate' as const;
const HRV = 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN' as const;
const STEPS = 'HKQuantityTypeIdentifierStepCount' as const;
const ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned' as const;
const CAFFEINE = 'HKQuantityTypeIdentifierDietaryCaffeine' as const;
const ALCOHOL = 'HKQuantityTypeIdentifierNumberOfAlcoholicBeverages' as const;
const DAYLIGHT = 'HKQuantityTypeIdentifierTimeInDaylight' as const;
const MINDFUL = 'HKCategoryTypeIdentifierMindfulSession' as const;
const RESPIRATORY = 'HKQuantityTypeIdentifierRespiratoryRate' as const;
const SPO2 = 'HKQuantityTypeIdentifierOxygenSaturation' as const;
const WRIST = 'HKQuantityTypeIdentifierAppleSleepingWristTemperature' as const;
const BREATHING = 'HKQuantityTypeIdentifierAppleSleepingBreathingDisturbances' as const;

const writable = [SLEEP, HR, RESTING, HRV, STEPS, ENERGY, CAFFEINE, ALCOHOL, DAYLIGHT, MINDFUL, RESPIRATORY, SPO2, WorkoutTypeIdentifier];
// Wrist temperature and breathing disturbances come from Apple Watch only; apps can't write them.
const read = [...writable, WRIST, BREATHING];
// Write access exists only so development builds can add sample data.
const share: typeof writable = __DEV__ ? writable : [];
const types = { toRead: read, toShare: share };

const stages: Record<CategoryValueSleepAnalysis, Stage> = {
  [CategoryValueSleepAnalysis.inBed]: 'inBed',
  [CategoryValueSleepAnalysis.asleep]: 'asleep',
  [CategoryValueSleepAnalysis.awake]: 'awake',
  [CategoryValueSleepAnalysis.asleepCore]: 'core',
  [CategoryValueSleepAnalysis.asleepDeep]: 'deep',
  [CategoryValueSleepAnalysis.asleepREM]: 'rem',
};
const values = Object.fromEntries(Object.entries(stages).map(([value, stage]) => [stage, Number(value)])) as Record<
  Stage,
  CategoryValueSleepAnalysis
>;

async function access(): Promise<Access> {
  if (!(await isHealthDataAvailableAsync())) return 'unavailable';
  const status = await getRequestStatusForAuthorization(types);
  return status === AuthorizationRequestStatus.unnecessary ? 'granted' : 'needed';
}

/** One value per day from a statistics collection. */
async function daily(
  identifier: typeof RESTING | typeof HRV | typeof STEPS | typeof ENERGY | typeof ALCOHOL | typeof DAYLIGHT,
  statistic: 'cumulativeSum' | 'discreteAverage',
  unit: string,
  since: Date,
) {
  const anchor = startOf(dayKey(since));
  const rows = await queryStatisticsCollectionForQuantity(identifier, [statistic], anchor, { day: 1 }, {
    filter: { date: { startDate: anchor } },
    unit,
  });
  return new Map(
    rows.flatMap((r) => {
      const q = statistic === 'cumulativeSum' ? r.sumQuantity : r.averageQuantity;
      return r.startDate && q ? [[dayKey(r.startDate), Math.round(q.quantity)] as const] : [];
    }),
  );
}

/** Hourly averages, as points at each hour's middle: enough detail to match to nights, far fewer than raw samples. */
async function hourly(identifier: typeof RESPIRATORY | typeof SPO2, unit: 'count/min' | '%', since: Date, scale = 1) {
  const rows = await queryStatisticsCollectionForQuantity(identifier, ['discreteAverage'], since, { hour: 1 }, {
    filter: { date: { startDate: since } },
    unit,
  });
  return rows.flatMap((r) =>
    r.startDate && r.averageQuantity ? [{ time: r.startDate.getTime() + 30 * 60000, value: r.averageQuantity.quantity * scale }] : [],
  );
}

/** One point per sample, at its middle. */
async function points(identifier: typeof WRIST | typeof BREATHING, unit: 'degC' | 'count', since: Date) {
  const samples = await queryQuantitySamples(identifier, { limit: 0, ascending: true, unit, filter: { date: { startDate: since } } });
  return samples.map((s) => ({ time: (s.startDate.getTime() + s.endDate.getTime()) / 2, value: s.quantity }));
}

/** Minutes per day from samples with a start and end, counted on the day they started. */
const minutesByDay = (samples: readonly { startDate: Date; endDate: Date }[]) => {
  const out = new Map<string, number>();
  for (const s of samples) out.set(dayKey(s.startDate), (out.get(dayKey(s.startDate)) ?? 0) + (s.endDate.getTime() - s.startDate.getTime()) / 60000);
  return new Map([...out].map(([day, m]) => [day, Math.round(m)]));
};

/** Missing permission or an older iOS shouldn't break the rest. */
const quietly = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

/** Runs writes a batch at a time; HealthKit has no bulk save. */
async function inBatches<T>(items: T[], write: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += 50) await Promise.all(items.slice(i, i + 50).map(write));
}

export default {
  name: 'Apple Health',
  access,
  async connect() {
    await requestAuthorization(types);
    return access();
  },
  async sleep(since) {
    const samples = await queryCategorySamples(SLEEP, { limit: 0, ascending: true, filter: { date: { startDate: since } } });
    return samples.map((s) => {
      const start = s.startDate.getTime();
      // Apple Watch and most apps record the zone the sample was taken in.
      const zone = (s.metadata as { HKTimeZone?: unknown } | undefined)?.HKTimeZone;
      return {
        stage: stages[s.value] ?? 'asleep',
        start,
        end: s.endDate.getTime(),
        source: s.sourceRevision?.source.name ?? 'Unknown',
        offset: typeof zone === 'string' ? offsetIn(zone, start) : undefined,
      };
    });
  },
  async days(since) {
    const filter = { date: { startDate: since } };
    const none = new Map<string, number>();
    const [steps, energy, resting, hrv, alcohol, daylight, caffeine, workouts, mindful] = await Promise.all([
      daily(STEPS, 'cumulativeSum', 'count', since),
      daily(ENERGY, 'cumulativeSum', 'kcal', since),
      daily(RESTING, 'discreteAverage', 'count/min', since),
      daily(HRV, 'discreteAverage', 'ms', since),
      quietly(daily(ALCOHOL, 'cumulativeSum', 'count', since), none),
      quietly(daily(DAYLIGHT, 'cumulativeSum', 'min', since), none),
      quietly(queryQuantitySamples(CAFFEINE, { limit: 0, unit: 'mg', filter }), []),
      quietly(queryWorkoutSamples({ limit: 0, filter }), []),
      quietly(queryCategorySamples(MINDFUL, { limit: 0, filter }), []),
    ]);
    // Only caffeine from 14:00 on counts; it's what keeps people up.
    const late = new Map<string, number>();
    for (const c of caffeine) {
      if (c.startDate.getHours() < 14) continue;
      const day = dayKey(c.startDate);
      late.set(day, (late.get(day) ?? 0) + Math.round(c.quantity));
    }
    const workout = minutesByDay(workouts);
    const mind = minutesByDay(mindful);
    const all = [steps, energy, resting, hrv, alcohol, daylight, late, workout, mind];
    const keys = [...new Set(all.flatMap((m) => [...m.keys()]))].sort();
    return keys.map(
      (day): Day => ({
        day,
        steps: steps.get(day),
        energy: energy.get(day),
        resting: resting.get(day),
        hrv: hrv.get(day),
        alcohol: alcohol.get(day),
        daylight: daylight.get(day),
        caffeineLate: late.get(day),
        workout: workout.get(day),
        mindful: mind.get(day),
      }),
    );
  },
  async heart(from, to) {
    const r = await queryStatisticsForQuantity(HR, ['discreteAverage', 'discreteMin'], {
      filter: { date: { startDate: new Date(from), endDate: new Date(to) } },
      unit: 'count/min',
    });
    return r.averageQuantity && r.minimumQuantity
      ? { avg: Math.round(r.averageQuantity.quantity), min: Math.round(r.minimumQuantity.quantity) }
      : undefined;
  },
  async heartSamples(from, to) {
    const samples = await queryQuantitySamples(HR, {
      limit: 0,
      ascending: true,
      unit: 'count/min',
      filter: { date: { startDate: new Date(from), endDate: new Date(to) } },
    });
    return samples.map((s) => ({ time: s.startDate.getTime(), value: s.quantity }));
  },
  manage() {
    Linking.openURL('x-apple-health://').catch(() => Linking.openSettings());
  },
  async vitals(since) {
    const [respiratory, spo2, temperature, disturbances] = await Promise.all([
      quietly(hourly(RESPIRATORY, 'count/min', since), []),
      quietly(hourly(SPO2, '%', since, 100), []),
      quietly(points(WRIST, 'degC', since), []),
      quietly(points(BREATHING, 'count', since), []),
    ]);
    return { respiratory, spo2, temperature, disturbances };
  },
  async write(sample: Sample) {
    // Replaces earlier sample data. HealthKit only lets an app delete what it wrote itself.
    const since = new Date(Date.now() - 400 * 24 * 3600 * 1000);
    await Promise.all(writable.map((type) => deleteObjects(type, { date: { startDate: since } })));
    // Recorded where this device is now, as Apple Watch would.
    const zone = { HKTimeZone: getCalendars()[0]?.timeZone ?? 'UTC' };
    await inBatches(sample.segments, (s) => saveCategorySample(SLEEP, values[s.stage], new Date(s.start), new Date(s.end), zone));
    await inBatches(sample.heart, (p) => saveQuantitySample(HR, 'count/min', p.value, new Date(p.time), new Date(p.time)));
    await inBatches(sample.days, async (d) => {
      const day = startOf(d.day).getTime();
      const at = (hours: number) => new Date(day + hours * 3600 * 1000);
      if (d.steps) await saveQuantitySample(STEPS, 'count', d.steps, at(9), at(19));
      if (d.energy) await saveQuantitySample(ENERGY, 'kcal', d.energy, at(9), at(19));
      if (d.resting) await saveQuantitySample(RESTING, 'count/min', d.resting, at(7), at(7));
      if (d.hrv) await saveQuantitySample(HRV, 'ms', d.hrv, at(4), at(4));
      if (d.daylight) await saveQuantitySample(DAYLIGHT, 'min', d.daylight, at(12), at(12 + d.daylight / 60));
    });
    const { caffeine, alcohol, workouts, mindful } = sample.events;
    await inBatches(caffeine, (p) => saveQuantitySample(CAFFEINE, 'mg', p.value, new Date(p.time), new Date(p.time)));
    await inBatches(alcohol, (p) => saveQuantitySample(ALCOHOL, 'count', p.value, new Date(p.time), new Date(p.time)));
    await inBatches(workouts, ([from, to]) => saveWorkoutSample(WorkoutActivityType.running, [], new Date(from), new Date(to)));
    await inBatches(mindful, ([from, to]) => saveCategorySample(MINDFUL, 0, new Date(from), new Date(to)));
    // Wrist temperature and breathing disturbances can't be written by apps, so only these two.
    await inBatches(sample.vitals.respiratory, (p) => saveQuantitySample(RESPIRATORY, 'count/min', p.value, new Date(p.time), new Date(p.time)));
    await inBatches(sample.vitals.spo2, (p) => saveQuantitySample(SPO2, '%', p.value / 100, new Date(p.time), new Date(p.time)));
  },
} satisfies HealthSource;
