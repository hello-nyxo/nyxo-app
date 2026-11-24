import {
  aggregateGroupByPeriod,
  aggregateRecord,
  deleteRecordsByTimeRange,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  insertRecords,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
  ExerciseType,
  MealType,
  MindfulnessSessionType,
  SdkAvailabilityStatus,
  SleepStageType,
  type Permission,
  type RecordType,
} from 'react-native-health-connect';

import Storage from 'expo-sqlite/kv-store';

import { dayKey, startOf } from '@/lib/days';

import type { Stage } from './night';
import type { Sample } from './sample-data';
import type { Access, Day, HealthSource } from './types';

const RECORDS: RecordType[] = [
  'SleepSession',
  'HeartRate',
  'RestingHeartRate',
  'HeartRateVariabilityRmssd',
  'Steps',
  'ActiveCaloriesBurned',
  'Nutrition',
  'ExerciseSession',
  'MindfulnessSession',
  'RespiratoryRate',
  'OxygenSaturation',
  'SkinTemperature',
];

/** Friendly names for the apps that most often write sleep. */
const APPS: Record<string, string> = {
  'com.ouraring.oura': 'Oura',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.google.android.apps.wellbeing': 'Digital Wellbeing',
  'com.samsung.android.shealth': 'Samsung Health',
  'com.fitbit.FitbitMobile': 'Fitbit',
  'com.withings.wiscale2': 'Withings',
  'com.garmin.android.apps.connectmobile': 'Garmin',
  'com.whoop.android': 'Whoop',
  'fi.nyxo.app': 'Sample',
};
// Write access exists only so development builds can add sample data.
const permissions: Permission[] = RECORDS.flatMap((recordType) => [
  { accessType: 'read', recordType } as Permission,
  ...(__DEV__ ? [{ accessType: 'write', recordType } as Permission] : []),
]);

const stages: Record<number, Stage> = {
  [SleepStageType.UNKNOWN]: 'asleep',
  [SleepStageType.SLEEPING]: 'asleep',
  [SleepStageType.AWAKE]: 'awake',
  [SleepStageType.OUT_OF_BED]: 'awake',
  [SleepStageType.LIGHT]: 'core',
  [SleepStageType.DEEP]: 'deep',
  [SleepStageType.REM]: 'rem',
};
const values: Record<Stage, number> = {
  asleep: SleepStageType.SLEEPING,
  inBed: SleepStageType.SLEEPING,
  awake: SleepStageType.AWAKE,
  core: SleepStageType.LIGHT,
  deep: SleepStageType.DEEP,
  rem: SleepStageType.REM,
};

const iso = (ms: number) => new Date(ms).toISOString();
const ms = (iso: string) => new Date(iso).getTime();
const between = (from: number, to: number) => ({ operator: 'between' as const, startTime: iso(from), endTime: iso(to) });
const after = (since: Date) => ({ operator: 'after' as const, startTime: since.toISOString() });
/** Missing permissions or data shouldn't break the rest of the screen. */
const quietly = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

// Health Connect can't tell "denied" from "never asked", so remember what was asked.
// A newer app version that reads more types asks once more, like HealthKit's `shouldRequest`.
const ASKED = 'health.asked';
const asked = () => new Set<string>(JSON.parse(Storage.getItemSync(ASKED) ?? '[]'));

async function access(): Promise<Access> {
  if ((await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE) return 'unavailable';
  await initialize();
  const granted = await getGrantedPermissions();
  // Sleep is the one permission the app needs; the rest add detail.
  const sleep = granted.some((g) => g.accessType === 'read' && 'recordType' in g && g.recordType === 'SleepSession');
  const unasked = RECORDS.some((r) => !asked().has(r));
  return sleep && !unasked ? 'granted' : 'needed';
}

/** Every record in a range: Health Connect pages results, and a year of data runs past one page. */
async function readAll<T extends RecordType>(type: T, timeRangeFilter: Parameters<typeof readRecords<T>>[1]['timeRangeFilter']) {
  const records: Awaited<ReturnType<typeof readRecords<T>>>['records'] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords(type, { timeRangeFilter, pageSize: 5000, pageToken });
    records.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return { records };
}

export default {
  name: 'Health Connect',
  access,
  async connect() {
    if ((await access()) === 'unavailable') return 'unavailable';
    await requestPermission(permissions);
    Storage.setItemSync(ASKED, JSON.stringify(RECORDS));
    return access();
  },
  async sleep(since) {
    const { records } = await readAll('SleepSession', after(since));
    return records.flatMap((r) => {
      const origin = r.metadata?.dataOrigin ?? 'Unknown';
      const source = APPS[origin] ?? origin;
      // Returned by the native module, though missing from its types.
      const seconds = (r as { startZoneOffset?: { totalSeconds: number } }).startZoneOffset?.totalSeconds;
      const offset = seconds === undefined ? undefined : Math.round(seconds / 60);
      if (!r.stages?.length) return [{ stage: 'asleep' as const, start: ms(r.startTime), end: ms(r.endTime), source, offset }];
      return r.stages.map((s) => ({ stage: stages[s.stage] ?? 'asleep', start: ms(s.startTime), end: ms(s.endTime), source, offset }));
    });
  },
  async days(since) {
    const range = after(startOf(dayKey(since)));
    const slicer = { period: 'DAYS' as const, length: 1 };
    const [steps, energy, resting, hrv, nutrition, exercise, mindful] = await Promise.all([
      quietly(aggregateGroupByPeriod({ recordType: 'Steps', timeRangeFilter: range, timeRangeSlicer: slicer }), []),
      quietly(aggregateGroupByPeriod({ recordType: 'ActiveCaloriesBurned', timeRangeFilter: range, timeRangeSlicer: slicer }), []),
      quietly(aggregateGroupByPeriod({ recordType: 'RestingHeartRate', timeRangeFilter: range, timeRangeSlicer: slicer }), []),
      quietly(readAll('HeartRateVariabilityRmssd', range), { records: [] }),
      quietly(readAll('Nutrition', range), { records: [] }),
      quietly(readAll('ExerciseSession', range), { records: [] }),
      quietly(readAll('MindfulnessSession', range), { records: [] }),
    ]);
    const out = new Map<string, Day>();
    const put = (day: string, d: Partial<Day>) => out.set(day, { ...out.get(day), ...d, day });
    for (const g of steps) if (g.result.COUNT_TOTAL) put(dayKey(ms(g.startTime)), { steps: Math.round(g.result.COUNT_TOTAL) });
    for (const g of energy) {
      const kcal = g.result.ACTIVE_CALORIES_TOTAL?.inKilocalories;
      if (kcal) put(dayKey(ms(g.startTime)), { energy: Math.round(kcal) });
    }
    for (const g of resting) if (g.result.BPM_AVG) put(dayKey(ms(g.startTime)), { resting: Math.round(g.result.BPM_AVG) });
    const byDay = new Map<string, number[]>();
    for (const r of hrv.records) {
      const day = dayKey(ms(r.time));
      byDay.set(day, [...(byDay.get(day) ?? []), r.heartRateVariabilityMillis]);
    }
    for (const [day, xs] of byDay) put(day, { hrv: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) });
    // Only caffeine from 14:00 on counts; it's what keeps people up.
    for (const r of nutrition.records) {
      const mg = r.caffeine?.inMilligrams;
      const start = new Date(r.startTime);
      if (!mg || start.getHours() < 14) continue;
      const day = dayKey(start);
      put(day, { caffeineLate: Math.round((out.get(day)?.caffeineLate ?? 0) + mg) });
    }
    const minutes = (records: { startTime: string; endTime: string }[], key: 'workout' | 'mindful') => {
      for (const r of records) {
        const day = dayKey(ms(r.startTime));
        put(day, { [key]: Math.round((out.get(day)?.[key] ?? 0) + (ms(r.endTime) - ms(r.startTime)) / 60000) });
      }
    };
    minutes(exercise.records, 'workout');
    minutes(mindful.records, 'mindful');
    return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
  },
  async heart(from, to) {
    const r = await quietly(aggregateRecord({ recordType: 'HeartRate', timeRangeFilter: between(from, to) }), undefined);
    return r?.BPM_AVG ? { avg: Math.round(r.BPM_AVG), min: Math.round(r.BPM_MIN) } : undefined;
  },
  async heartSamples(from, to) {
    const { records } = await quietly(readRecords('HeartRate', { timeRangeFilter: between(from, to) }), { records: [] });
    return records.flatMap((r) => r.samples.map((s) => ({ time: ms(s.time), value: s.beatsPerMinute })));
  },
  manage() {
    openHealthConnectSettings();
  },
  async vitals(since) {
    const range = after(since);
    const [respiratory, spo2, skin] = await Promise.all([
      quietly(readAll('RespiratoryRate', range), { records: [] }),
      quietly(readAll('OxygenSaturation', range), { records: [] }),
      quietly(readAll('SkinTemperature', range), { records: [] }),
    ]);
    return {
      respiratory: respiratory.records.map((r) => ({ time: ms(r.time), value: r.rate })),
      spo2: spo2.records.map((r) => ({ time: ms(r.time), value: r.percentage })),
      // Health Connect stores skin temperature as changes from the device's baseline.
      temperature: skin.records.flatMap((r) => r.deltas.map((d) => ({ time: ms(d.time), value: d.delta.inCelsius }))),
    };
  },
  async write(sample: Sample) {
    // Replaces earlier sample data. Health Connect only lets an app delete what it wrote itself.
    const since = new Date(Date.now() - 400 * 24 * 3600 * 1000);
    await Promise.all(RECORDS.map((type) => quietly(deleteRecordsByTimeRange(type, after(since)), undefined)));
    // Sleep: one session per night.
    const nights: Sample['segments'][] = [];
    for (const s of sample.segments) {
      const last = nights.at(-1);
      if (last && s.start - last[last.length - 1].end < 3 * 3600 * 1000) last.push(s);
      else nights.push([s]);
    }
    await insertRecords(
      nights.map((night) => ({
        recordType: 'SleepSession',
        startTime: iso(night[0].start),
        endTime: iso(night[night.length - 1].end),
        stages: night.map((s) => ({ startTime: iso(s.start), endTime: iso(s.end), stage: values[s.stage] })),
      })),
    );
    // Heart rate: one record per night holding its samples.
    const hearts = nights.map((night) => sample.heart.filter((p) => p.time >= night[0].start && p.time < night[night.length - 1].end));
    await insertRecords(
      hearts
        .filter((h) => h.length)
        .map((h) => ({
          recordType: 'HeartRate',
          startTime: iso(h[0].time),
          endTime: iso(h[h.length - 1].time + 1000),
          samples: h.map((p) => ({ time: iso(p.time), beatsPerMinute: p.value })),
        })),
    );
    // insertRecords takes one record type per call.
    const at = (day: string, hours: number) => iso(startOf(day).getTime() + hours * 3600 * 1000);
    const days = sample.days;
    await insertRecords(
      days.flatMap((d) => (d.steps ? [{ recordType: 'Steps' as const, startTime: at(d.day, 9), endTime: at(d.day, 19), count: d.steps }] : [])),
    );
    await insertRecords(
      days.flatMap((d) =>
        d.energy
          ? [{ recordType: 'ActiveCaloriesBurned' as const, startTime: at(d.day, 9), endTime: at(d.day, 19), energy: { value: d.energy, unit: 'kilocalories' as const } }]
          : [],
      ),
    );
    await insertRecords(days.flatMap((d) => (d.resting ? [{ recordType: 'RestingHeartRate' as const, time: at(d.day, 7), beatsPerMinute: d.resting }] : [])));
    await insertRecords(
      days.flatMap((d) => (d.hrv ? [{ recordType: 'HeartRateVariabilityRmssd' as const, time: at(d.day, 4), heartRateVariabilityMillis: d.hrv }] : [])),
    );
    const { caffeine, workouts, mindful } = sample.events;
    await insertRecords(
      caffeine.map((p) => ({ recordType: 'Nutrition' as const, startTime: iso(p.time), endTime: iso(p.time + 60000), caffeine: { value: p.value, unit: 'milligrams' as const }, mealType: MealType.SNACK })),
    );
    await insertRecords(
      workouts.map(([from, to]) => ({ recordType: 'ExerciseSession' as const, startTime: iso(from), endTime: iso(to), exerciseType: ExerciseType.RUNNING })),
    );
    await quietly(
      insertRecords(
        mindful.map(([from, to]) => ({
          recordType: 'MindfulnessSession' as const,
          startTime: iso(from),
          endTime: iso(to),
          mindfulnessSessionType: MindfulnessSessionType.MEDITATION,
        })),
      ),
      [],
    );
    const { respiratory, spo2, temperature } = sample.vitals;
    await insertRecords(respiratory.map((p) => ({ recordType: 'RespiratoryRate' as const, time: iso(p.time), rate: p.value })));
    await insertRecords(spo2.map((p) => ({ recordType: 'OxygenSaturation' as const, time: iso(p.time), percentage: p.value })));
    // One record per night, as a change from the sample's own baseline.
    await quietly(
      insertRecords(
        temperature.map((p) => ({
          recordType: 'SkinTemperature' as const,
          startTime: iso(p.time - 3600 * 1000),
          endTime: iso(p.time + 3600 * 1000),
          deltas: [{ time: iso(p.time), delta: { value: p.value - 35.7, unit: 'celsius' as const } }],
        })),
      ),
      [],
    );
  },
} satisfies HealthSource;
