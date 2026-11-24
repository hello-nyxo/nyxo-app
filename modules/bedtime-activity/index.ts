import { requireOptionalNativeModule } from 'expo-modules-core'

type NativeBedtimeActivity = {
  areActivitiesEnabled: () => boolean
  startActivity: (
    bedtimeEpochMs: number,
    phase: string,
    subtitle: string
  ) => Promise<boolean>
  updateActivity: (
    bedtimeEpochMs: number,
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
  phase: string,
  subtitle: string
): Promise<void> => {
  try {
    await native?.updateActivity(bedtime.valueOf(), phase, subtitle)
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
