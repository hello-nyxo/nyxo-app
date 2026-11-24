import { Platform } from 'react-native'
import { Night } from '@typings/Sleepdata'
import {
  formatHKSample,
  HKSleepSample,
  HK_SLEEP_VALUE
} from '@helpers/sleep/health-kit-helper'

const SLEEP_IDENTIFIER = 'HKCategoryTypeIdentifierSleepAnalysis' as const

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
      toRead: [SLEEP_IDENTIFIER],
      toShare: [SLEEP_IDENTIFIER]
    })
  } catch {
    return false
  }
}

export const querySleepNights = async (
  from: Date,
  to: Date
): Promise<Night[]> => {
  const healthkit = getModule()
  if (!healthkit) return []
  try {
    const samples = await healthkit.queryCategorySamples(SLEEP_IDENTIFIER, {
      filter: { date: { startDate: from, endDate: to } },
      limit: -1,
      ascending: true
    })
    return samples.map((sample) => formatHKSample(sample as HKSleepSample))
  } catch (error) {
    console.warn('HealthKit sleep query failed', error)
    return []
  }
}

/**
 * Manual entry writes through to HealthKit so the user's data has one home
 * (and survives deleting Nyxo). Saves both in-bed and asleep for the span.
 */
export const saveManualNight = async (
  start: Date,
  end: Date
): Promise<Night[]> => {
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
