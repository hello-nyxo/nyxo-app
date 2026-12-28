import { getNightDuration } from '@helpers/sleep/sleep'
import { HealthKitSleepResponse, Night, Value } from '@typings/Sleepdata'

/**
 * HKCategoryValueSleepAnalysis raw values. Core/Deep/REM stages (3-5, Apple
 * Watch on iOS 16+) all count as asleep; only awake (2) breaks a night up.
 */
export const HK_SLEEP_VALUE = {
  inBed: 0,
  asleepUnspecified: 1,
  awake: 2,
  asleepCore: 3,
  asleepDeep: 4,
  asleepREM: 5
} as const

/** Shape of @kingstinct/react-native-healthkit category samples we consume. */
export type HKSleepSample = {
  uuid: string
  value: number
  startDate: Date
  endDate: Date
  sourceRevision?: { source?: { name?: string; bundleIdentifier?: string } }
}

export const sleepAnalysisValueToValue = (raw: number): Value => {
  switch (raw) {
    case HK_SLEEP_VALUE.inBed:
      return Value.InBed
    case HK_SLEEP_VALUE.awake:
      return Value.Awake
    default:
      return Value.Asleep
  }
}

export const formatHKSample = (sample: HKSleepSample): Night => {
  const startDate = new Date(sample.startDate).toISOString()
  const endDate = new Date(sample.endDate).toISOString()

  return {
    id: sample.uuid,
    sourceId: sample.sourceRevision?.source?.bundleIdentifier ?? 'unknown',
    sourceName: sample.sourceRevision?.source?.name ?? 'Health',
    value: sleepAnalysisValueToValue(sample.value),
    stage: ([undefined, 'asleep', 'awake', 'core', 'deep', 'rem'] as const)[
      sample.value
    ],
    startDate,
    endDate,
    totalDuration: getNightDuration(startDate, endDate)
  }
}

/** Legacy string-valued response shape, kept for the manual-entry path. */
export const formatHealthKitResponse = (
  hkSample: HealthKitSleepResponse
): Night => {
  const startDate = new Date(hkSample.startDate).toISOString()
  const endDate = new Date(hkSample.endDate).toISOString()

  return {
    id: hkSample.uuid,
    sourceId: hkSample.sourceId,
    sourceName: hkSample.sourceName,
    value: healthKitSampleToValue(hkSample.value),
    startDate,
    endDate,
    totalDuration: getNightDuration(startDate, endDate)
  }
}

export const healthKitSampleToValue = (healthKitSample: string): Value => {
  switch (healthKitSample) {
    case 'INBED':
      return Value.InBed
    case 'ASLEEP':
      return Value.Asleep
    case 'AWAKE':
      return Value.Awake
    default:
      return Value.InBed
  }
}
