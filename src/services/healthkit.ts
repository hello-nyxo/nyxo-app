import { format, parseISO } from 'date-fns'
import {
  alignLateWakes,
  exerciseDay,
  resolveSamples,
  sessions,
  summarize,
  Recap
} from '@helpers/sleep/recap'
import { Platform } from 'react-native'
import { isTestBuild } from '@helpers/environment'
import { Night } from '@typings/Sleepdata'
import {
  formatHKSample,
  HKSleepSample,
  HK_SLEEP_VALUE
} from '@helpers/sleep/health-kit-helper'

const SLEEP_IDENTIFIER = 'HKCategoryTypeIdentifierSleepAnalysis' as const

const types = {
  heart: 'HKQuantityTypeIdentifierHeartRate',
  hrv: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  temperature: 'HKQuantityTypeIdentifierAppleSleepingWristTemperature',
  breathing: 'HKQuantityTypeIdentifierRespiratoryRate',
  exercise: 'HKQuantityTypeIdentifierAppleExerciseTime'
} as const

type HealthKitModule = typeof import('@kingstinct/react-native-healthkit')

let cachedModule: HealthKitModule | null | undefined

/**
 * The native module only exists in dev-client / release builds on iOS.
 * Everywhere else (Expo Go, Android, tests) every call degrades to a no-op.
 */
const getModule = (): HealthKitModule | undefined => {
  if (Platform.OS !== 'ios') return undefined
  if (cachedModule !== undefined) return cachedModule ?? undefined
  try {
    cachedModule = require('@kingstinct/react-native-healthkit')
  } catch {
    cachedModule = null
  }
  return cachedModule ?? undefined
}

export const isHealthKitAvailable = (): boolean => {
  try {
    return getModule()?.isHealthDataAvailable() ?? false
  } catch {
    return false
  }
}

export const requestSleepPermission = async (): Promise<boolean> => {
  const healthkit = getModule()
  if (!healthkit) return false
  try {
    return await healthkit.requestAuthorization({
      toRead: [SLEEP_IDENTIFIER, ...Object.values(types)],
      // Only the test-only sample generator needs write access.
      ...(isTestBuild ? { toShare: [SLEEP_IDENTIFIER] as const } : {})
    })
  } catch {
    return false
  }
}

export type HealthSnapshot = {
  nights: Night[]
  recaps: Recap[]
  partial: boolean
}

export async function readHealth(
  from: Date,
  to: Date,
  expanded: boolean
): Promise<HealthSnapshot> {
  const hk = getModule()
  if (!hk) throw new Error('Health unavailable')
  const raw = await hk.queryCategorySamples(SLEEP_IDENTIFIER, {
    filter: { date: { startDate: from, endDate: to } },
    limit: -1,
    ascending: true
  })
  const samples = resolveSamples(
    raw
      .filter(
        (r) =>
          Number.isInteger(r.value) &&
          r.value >= 0 &&
          r.value <= 5 &&
          +r.endDate <= +to &&
          +r.endDate > +r.startDate
      )
      .map((r) => formatHKSample(r as HKSleepSample))
  )
  const bouts = sessions(samples, to)
  const nights = alignLateWakes(samples, bouts)
  if (!expanded || !bouts.length)
    return {
      nights,
      recaps: bouts.map((b) => ({ ...b, pulse: [] })),
      partial: false
    }

  // Restrict quantity reads to actual sessions, excluding daytime workout heart rates.
  const windows = bouts.map((b) => ({
    date: { startDate: new Date(b.start), endDate: new Date(b.end) }
  }))
  const options = {
    filter: windows.length === 1 ? windows[0] : { OR: windows },
    limit: -1,
    ascending: true
  }
  let partial = false
  async function optional<T>(
    query: () => Promise<readonly T[]>
  ): Promise<readonly T[]> {
    try {
      return await query()
    } catch {
      partial = true
      return []
    }
  }
  // Exercise on the preceding calendar day, truncated at sleep onset.
  // Let HealthKit sum cumulative samples across sources. No sample is not zero.
  const days = bouts.map((b) => ({
    date: {
      startDate: parseISO(exerciseDay(b.date)),
      endDate: new Date(Math.min(b.start, +parseISO(b.date)))
    }
  }))
  const [heart, hrv, temperature, breathing, totals] = await Promise.all([
    optional(() =>
      hk.queryQuantitySamples(types.heart, { ...options, unit: 'count/min' })
    ),
    optional(() =>
      hk.queryQuantitySamples(types.hrv, { ...options, unit: 'ms' })
    ),
    optional(() =>
      hk.queryQuantitySamples(types.temperature, { ...options, unit: 'degC' })
    ),
    optional(() =>
      hk.queryQuantitySamples(types.breathing, {
        ...options,
        unit: 'count/min'
      })
    ),
    optional(() =>
      hk.queryStatisticsCollectionForQuantity(
        types.exercise,
        ['cumulativeSum'],
        days[0].date.startDate,
        { day: 1 },
        { filter: days.length === 1 ? days[0] : { OR: days }, unit: 'min' }
      )
    )
  ])
  const exercise: Record<string, number> = {}
  for (const bucket of totals) {
    const sum = bucket.sumQuantity?.quantity
    if (
      bucket.startDate &&
      sum !== undefined &&
      Number.isFinite(sum) &&
      sum >= 0
    )
      exercise[format(bucket.startDate, 'yyyy-MM-dd')] = Math.round(sum)
  }
  return {
    nights,
    recaps: bouts.map((b) =>
      summarize(b, { heart, hrv, temperature, breathing, exercise })
    ),
    partial
  }
}

/** When the first sleep record began, or undefined if there is none to read. */
export async function firstSleep(): Promise<Date | undefined> {
  const hk = getModule()
  if (!hk) throw new Error('Health unavailable')
  const [first] = await hk.queryCategorySamples(SLEEP_IDENTIFIER, {
    limit: 1,
    ascending: true
  })
  return first && new Date(first.startDate)
}

/** Test-only sample nights for the profile screen. */
export const saveManualNight = async (
  start: Date,
  end: Date
): Promise<Night[]> => {
  if (!isTestBuild) return []
  const healthkit = getModule()
  if (!healthkit) return []
  try {
    const inBed = await healthkit.saveCategorySample(
      SLEEP_IDENTIFIER,
      HK_SLEEP_VALUE.inBed,
      start,
      end
    )
    const asleep = await healthkit.saveCategorySample(
      SLEEP_IDENTIFIER,
      HK_SLEEP_VALUE.asleepUnspecified,
      start,
      end
    )
    return [inBed, asleep]
      .filter((sample) => sample != null)
      .map((sample) => formatHKSample(sample as HKSleepSample))
  } catch (error) {
    console.warn('HealthKit save failed', error)
    return []
  }
}
