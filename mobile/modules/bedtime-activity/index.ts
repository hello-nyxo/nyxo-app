import { getCurrentLocale } from '@config/i18n'
import { requireOptionalNativeModule } from 'expo-modules-core'

type NativeBedtimeActivity = {
  syncWidgets: (pairs: number[], fi: boolean) => Promise<void>
  blocking: (
    action: string,
    bed: number,
    length: number,
    fi: boolean
  ) => Promise<string>
  areActivitiesEnabled: () => boolean
  startActivity: (
    bedtimeEpochMs: number,
    windEpochMs: number,
    fi: boolean,
    phase: string,
    subtitle: string
  ) => Promise<boolean>
  updateActivity: (
    bedtimeEpochMs: number,
    windEpochMs: number,
    fi: boolean,
    phase: string,
    subtitle: string
  ) => Promise<void>
  endActivity: () => Promise<void>
  hasActiveActivity: () => Promise<boolean>
}

/**
 * Null in Expo Go, on Android, and in tests — every export degrades
 * to a no-op there.
 */
const native =
  requireOptionalNativeModule<NativeBedtimeActivity>('BedtimeActivity')

export const areActivitiesEnabled = (): boolean => {
  try {
    return native?.areActivitiesEnabled() ?? false
  } catch {
    return false
  }
}

export const startActivity = async (
  bedtime: Date,
  wind: Date,
  phase: string,
  subtitle: string
): Promise<boolean> => {
  if (!native) {
    console.warn('[BedtimeActivity] native module missing')
    return false
  }
  try {
    const started = await native.startActivity(
      bedtime.valueOf(),
      wind.valueOf(),
      getCurrentLocale() === 'fi',
      phase,
      subtitle
    )
    return started
  } catch (error) {
    console.warn('[BedtimeActivity] start threw', error)
    return false
  }
}

export const updateActivity = async (
  bedtime: Date,
  wind: Date,
  phase: string,
  subtitle: string
): Promise<void> => {
  try {
    await native?.updateActivity(
      bedtime.valueOf(),
      wind.valueOf(),
      getCurrentLocale() === 'fi',
      phase,
      subtitle
    )
  } catch {
    // ignore
  }
}

export const endActivity = async (): Promise<void> => {
  try {
    await native?.endActivity()
  } catch {
    // ignore
  }
}

export const hasActiveActivity = async (): Promise<boolean> => {
  try {
    return (await native?.hasActiveActivity()) ?? false
  } catch {
    return false
  }
}

export async function publishEvenings(pairs: number[]) {
  try {
    await native?.syncWidgets(pairs, getCurrentLocale() === 'fi')
  } catch {
    return
  }
}
export async function manageBlocking(
  action: 'choose' | 'sync' | 'disable',
  bed: number,
  length: number
) {
  try {
    return (
      (await native?.blocking(
        action,
        bed,
        length,
        getCurrentLocale() === 'fi'
      )) ?? 'unsupported'
    )
  } catch {
    return 'failed'
  }
}
