import { BedtimeTarget, getPhase } from '@helpers/bedtime'
import translate from '@config/i18n'
import {
  endActivity,
  hasActiveActivity,
  startActivity,
  updateActivity
} from '../../modules/bedtime-activity'

export const subtitleFor = (target: BedtimeTarget): string => {
  if (!target.trip) return ''
  return translate('JETLAG.ACTIVITY_SUBTITLE', {
    day: target.trip.day,
    total: target.trip.totalDays,
    destination: target.trip.destination
  })
}

// Set when the user starts wind-down manually before the window opens, so
// the periodic sync doesn't immediately end their activity.
let manualWindDownUntil: Date | undefined
let dismissedBedtime: number | undefined

/**
 * Bring the Live Activity in line with the current phase. Called on app
 * foreground and on a minute tick while the app is open — the countdown
 * itself renders natively and needs no updates.
 */
export const syncBedtimeActivity = async (
  target: BedtimeTarget,
  now: Date = new Date()
): Promise<void> => {
  if (dismissedBedtime === target.bedtime.valueOf() || now >= target.bedtime) {
    await endActivity()
    return
  }
  let phase = getPhase(target, now)

  if (phase === 'day') {
    if (
      manualWindDownUntil &&
      +manualWindDownUntil === +target.bedtime &&
      now < manualWindDownUntil
    ) {
      phase = 'winddown'
    } else {
      manualWindDownUntil = undefined
      await endActivity()
      return
    }
  }

  const subtitle = subtitleFor(target)
  if (await hasActiveActivity()) {
    await updateActivity(target.bedtime, target.windDownStart, phase, subtitle)
  } else {
    await startActivity(target.bedtime, target.windDownStart, phase, subtitle)
  }
}

/** Manual early start from the Tonight screen ("start wind-down now"). */
export const startWindDownNow = async (
  target: BedtimeTarget
): Promise<boolean> => {
  dismissedBedtime = undefined
  const started = await startActivity(
    target.bedtime,
    target.windDownStart,
    'winddown',
    subtitleFor(target)
  )
  if (started) {
    manualWindDownUntil = target.bedtime
  }
  return started
}

export const stopWindDown = async (target: BedtimeTarget): Promise<void> => {
  dismissedBedtime = target.bedtime.valueOf()
  manualWindDownUntil = undefined
  await endActivity()
}
