import { Night, Value } from '@typings/Sleepdata'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'

const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length

/** Sample standard deviation (n-1), matching d3.deviation */
const deviation = (values: number[]): number => {
  const avg = mean(values)
  const variance =
    values.reduce((sum, value) => sum + (value - avg) ** 2, 0) /
    (values.length - 1)
  return Math.sqrt(variance)
}

/**
 * A whole night assembled from HealthKit samples, anchored to the morning
 * it ends on. Grouping by (end + 12h) keeps nights that straddle midnight
 * in one piece — the per-calendar-day splitting the old selectors did made
 * an 8-hour night look like two fragments.
 */
export type SleepNight = {
  /** yyyy-MM-dd of the morning the night ended on */
  date: string
  bedStart: string
  bedEnd: string
  sleepStart?: string
  sleepEnd?: string
  inBedMinutes: number
  asleepMinutes: number
}

// A recorded sleep interval is required for a sleep-based suggestion.
// A short nap or an in-bed-only entry still belongs in the user's history.
export const isRecordedSleepNight = (
  night: SleepNight,
  now: Date
): night is SleepNight & { sleepStart: string; sleepEnd: string } =>
  !!night.sleepStart &&
  !!night.sleepEnd &&
  night.asleepMinutes >= 120 &&
  night.asleepMinutes <= 900 &&
  new Date(night.sleepStart) < new Date(night.sleepEnd) &&
  new Date(night.sleepEnd) <= now

const MINUTES_PER_DAY = 24 * 60
const NOON = 12 * 60

/** Minutes from the previous noon (bedtimes ~21:00-03:00 stay contiguous). */
export const minutesFromNoon = (date: Date): number => {
  const minutes = date.getHours() * 60 + date.getMinutes()
  return (minutes - NOON + MINUTES_PER_DAY) % MINUTES_PER_DAY
}

// A late wake belongs above 1440 on the previous-noon chart. Wrapping it
// to the top of the plot would collapse the bar and skew mean wake time.
export function nightAxis(time: string, morning: string) {
  const d = new Date(time)
  return (
    NOON +
    d.getHours() * 60 +
    d.getMinutes() +
    differenceInCalendarDays(d, parseISO(morning)) * MINUTES_PER_DAY
  )
}

export const noonToClockMinutes = (minutesFromNoonValue: number): number =>
  Math.round(minutesFromNoonValue + NOON) % MINUTES_PER_DAY

type Interval = { start: number; end: number }

/**
 * Minutes covered by the union of intervals — overlaps count once, since
 * two sources (iPhone + Watch) often log the same span.
 */
export const unionMinutes = (intervals: Interval[]): number => {
  if (intervals.length === 0) return 0
  const sorted = [...intervals].sort((a, b) => a.start - b.start)
  let total = 0
  let { start, end } = sorted[0]
  for (const interval of sorted.slice(1)) {
    if (interval.start > end) {
      total += end - start
      start = interval.start
      end = interval.end
    } else if (interval.end > end) {
      end = interval.end
    }
  }
  total += end - start
  return Math.round(total / 60000)
}

// Use a local calendar boundary even when a daylight-saving change occurs.
export const nightKey = (end: Date) =>
  format(end.getHours() >= 12 ? addDays(end, 1) : end, 'yyyy-MM-dd')

export const groupIntoSleepNights = (nights: Night[]): SleepNight[] => {
  type Draft = {
    start: Date
    end: Date
    sleepStart?: Date
    sleepEnd?: Date
    inBed: Interval[]
    asleep: Interval[]
  }
  const byNight = new Map<string, Draft>()

  for (const sample of nights) {
    const start = new Date(sample.startDate)
    const end = new Date(sample.endDate)
    const key = sample.morningDate ?? nightKey(end)
    const draft = byNight.get(key) ?? {
      start,
      end,
      inBed: [],
      asleep: []
    }
    if (start < draft.start) draft.start = start
    if (end > draft.end) draft.end = end
    const interval = { start: start.valueOf(), end: end.valueOf() }
    if (sample.value === Value.Asleep) {
      draft.asleep.push(interval)
      if (!draft.sleepStart || start < draft.sleepStart)
        draft.sleepStart = start
      if (!draft.sleepEnd || end > draft.sleepEnd) draft.sleepEnd = end
    } else if (sample.value === Value.InBed) {
      draft.inBed.push(interval)
    }
    byNight.set(key, draft)
  }

  return [...byNight.entries()]
    .map(([date, draft]) => ({
      date,
      bedStart: draft.start.toISOString(),
      bedEnd: draft.end.toISOString(),
      sleepStart: draft.sleepStart?.toISOString(),
      sleepEnd: draft.sleepEnd?.toISOString(),
      inBedMinutes: unionMinutes(draft.inBed),
      asleepMinutes: unionMinutes(draft.asleep)
    }))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
}

export type ConsistencyStats = {
  nightsTracked: number
  /** Mean recorded sleep, minutes */
  avgDurationMinutes: number
  /** Clock minutes from midnight */
  avgBedtimeMinutes: number
  avgWakeMinutes: number
  /** Std deviation of bedtime, minutes; undefined below 2 nights */
  bedtimeRegularityMinutes?: number
}

export const nightsInRange = (
  sleepNights: SleepNight[],
  rangeDays: number,
  now: Date = new Date()
): SleepNight[] =>
  sleepNights.filter(
    (night) =>
      differenceInCalendarDays(now, parseISO(night.date)) < rangeDays &&
      differenceInCalendarDays(now, parseISO(night.date)) >= 0
  )

export const computeConsistencyStats = (
  sleepNights: SleepNight[],
  rangeDays: number,
  now: Date = new Date()
): ConsistencyStats | undefined => {
  const inRange = nightsInRange(sleepNights, rangeDays, now).filter(
    (n) => n.asleepMinutes > 0
  )
  if (inRange.length === 0) return undefined

  const durations = inRange.map((night) => night.asleepMinutes)
  const bedtimes = inRange.map((night) => nightAxis(night.bedStart, night.date))
  const wakes = inRange.map((night) => nightAxis(night.bedEnd, night.date))

  return {
    nightsTracked: inRange.length,
    avgDurationMinutes: Math.round(mean(durations)),
    avgBedtimeMinutes: noonToClockMinutes(mean(bedtimes)),
    avgWakeMinutes: noonToClockMinutes(mean(wakes)),
    bedtimeRegularityMinutes:
      inRange.length >= 2 ? Math.round(deviation(bedtimes)) : undefined
  }
}
