import { addDays, addMinutes, set, subMinutes } from 'date-fns'

export type BedtimePhase = 'day' | 'winddown' | 'overtime'

export type BedtimeTarget = {
  bedtime: Date
  windDownStart: Date
  source: 'goal' | 'jetlag'
  /** Present when the target comes from an active jet lag plan */
  trip?: {
    destination: string
    day: number
    totalDays: number
  }
}

const MINUTES_PER_DAY = 24 * 60

/**
 * The bedtime occurrence for "tonight". A sleep day runs noon→noon: before
 * noon you are still in last night's sleep day (an 01:30 open with a 22:30
 * goal means bedtime has passed — overtime, not tomorrow's target).
 * Evening goal times (>= 12:00) land on the base day, small-hours goal
 * times (< 12:00) on the following calendar day.
 */
export const bedtimeForTonight = (
  goalBedtimeMinutes: number,
  now: Date = new Date()
): Date => {
  const minutes =
    ((goalBedtimeMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const base = now.getHours() < 12 ? addDays(now, -1) : now
  const day = minutes < 12 * 60 ? addDays(base, 1) : base

  return set(day, {
    hours: Math.floor(minutes / 60),
    minutes: minutes % 60,
    seconds: 0,
    milliseconds: 0
  })
}

export const getPhase = (
  target: BedtimeTarget,
  now: Date = new Date()
): BedtimePhase => {
  if (now < target.windDownStart) return 'day'
  if (now < target.bedtime) return 'winddown'
  if (now < addMinutes(target.bedtime, 90)) return 'overtime'
  return 'day'
}

export const buildTarget = (
  goalBedtimeMinutes: number,
  windDownMinutes: number,
  now: Date = new Date()
): BedtimeTarget => {
  const bedtime = bedtimeForTonight(goalBedtimeMinutes, now)
  return {
    bedtime,
    windDownStart: subMinutes(bedtime, windDownMinutes),
    source: 'goal'
  }
}
