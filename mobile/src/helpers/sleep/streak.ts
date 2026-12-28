import { addDays, format, parseISO } from 'date-fns'
import { minutesFromNoon, SleepNight } from './consistency'

const MINUTES_PER_DAY = 24 * 60

/** Minutes between two noon-space clock values, wrapping at 24h. */
const circularDistance = (a: number, b: number): number => {
  const raw = Math.abs(a - b) % MINUTES_PER_DAY
  return Math.min(raw, MINUTES_PER_DAY - raw)
}

const goalToNoon = (clockMinutes: number): number =>
  (((clockMinutes - 12 * 60) % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
  MINUTES_PER_DAY

/** Default slack around the goal bedtime for a night to count as on-goal. */
export const ON_GOAL_TOLERANCE_MINUTES = 30

/**
 * A night is "on goal" when you got into bed within the tolerance of the
 * goal bedtime — the consistency thesis, made binary for streaks and rings.
 */
export const isNightOnGoal = (
  night: SleepNight,
  goalBedtimeMinutes: number,
  toleranceMinutes: number = ON_GOAL_TOLERANCE_MINUTES
): boolean =>
  circularDistance(
    minutesFromNoon(new Date(night.bedStart)),
    goalToNoon(goalBedtimeMinutes)
  ) <= toleranceMinutes

/** Goal sleep length implied by the bedtime/wake pair, in minutes. */
export const goalDurationMinutes = (
  goalBedtimeMinutes: number,
  goalWakeMinutes: number
): number => {
  const duration =
    (((goalWakeMinutes - goalBedtimeMinutes) % MINUTES_PER_DAY) +
      MINUTES_PER_DAY) %
    MINUTES_PER_DAY
  return duration === 0 ? MINUTES_PER_DAY : duration
}

export type DaySummary = {
  /** yyyy-MM-dd of the morning the night ended on */
  date: string
  hasData: boolean
  /** 0..1 share of the goal duration actually slept */
  progress: number
  onGoal: boolean
  isToday: boolean
}

/**
 * One entry per day for the trailing `days` window ending today, in
 * chronological order — feeds the week strip's rings.
 */
export const summarizeRecentDays = (
  sleepNights: SleepNight[],
  goalBedtimeMinutes: number,
  goalWakeMinutes: number,
  days = 7,
  now: Date = new Date()
): DaySummary[] => {
  const byDate = new Map(sleepNights.map((night) => [night.date, night]))
  const goal = goalDurationMinutes(goalBedtimeMinutes, goalWakeMinutes)
  const today = format(now, 'yyyy-MM-dd')

  return Array.from({ length: days }, (_, index) => {
    const date = format(addDays(now, index - (days - 1)), 'yyyy-MM-dd')
    const night = byDate.get(date)
    if (!night) {
      return {
        date,
        hasData: false,
        progress: 0,
        onGoal: false,
        isToday: date === today
      }
    }
    const slept =
      night.asleepMinutes > 0 ? night.asleepMinutes : night.inBedMinutes
    return {
      date,
      hasData: true,
      progress: Math.min(slept / goal, 1),
      onGoal: isNightOnGoal(night, goalBedtimeMinutes),
      isToday: date === today
    }
  })
}

/**
 * Consecutive on-goal nights counting back from the most recent morning.
 * Last night (ending today) may simply not have synced yet, so a missing
 * entry for today is skipped rather than breaking the run.
 */
export const computeStreak = (
  sleepNights: SleepNight[],
  goalBedtimeMinutes: number,
  now: Date = new Date()
): number => {
  const byDate = new Map(sleepNights.map((night) => [night.date, night]))
  let cursor = format(now, 'yyyy-MM-dd')
  if (!byDate.has(cursor)) {
    cursor = format(addDays(parseISO(cursor), -1), 'yyyy-MM-dd')
  }

  let streak = 0
  for (;;) {
    const night = byDate.get(cursor)
    if (!night || !isNightOnGoal(night, goalBedtimeMinutes)) break
    streak += 1
    cursor = format(addDays(parseISO(cursor), -1), 'yyyy-MM-dd')
  }
  return streak
}
