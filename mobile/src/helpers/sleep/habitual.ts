import { Night, Value } from '@typings/Sleepdata'
import { addHours, differenceInCalendarDays, format } from 'date-fns'

export type HabitualWindow = {
  /** Median bedtime as minutes from midnight (0..1439) */
  bedtimeMinutes: number
  /** Median wake time as minutes from midnight (0..1439) */
  wakeMinutes: number
  /** Number of nights the estimate is based on */
  sampleCount: number
}

const MINUTES_PER_DAY = 24 * 60
/** Shift so a 21:00-03:00 bedtime cluster doesn't wrap around midnight */
const NOON = 12 * 60

const toMinutesFromNoon = (date: Date): number => {
  const minutes = date.getHours() * 60 + date.getMinutes()
  return (minutes - NOON + MINUTES_PER_DAY) % MINUTES_PER_DAY
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid]
}

const fromNoonToMinutesFromMidnight = (minutesFromNoon: number): number =>
  Math.round(minutesFromNoon + NOON) % MINUTES_PER_DAY

/**
 * Derive the user's habitual sleep window from recent nights: the median
 * start of the night's first sleep sample and median end of its last.
 * Prefers ASLEEP samples, falls back to INBED (phone-only tracking).
 */
export const deriveHabitualWindow = (
  nights: Night[],
  daysBack = 14,
  now: Date = new Date()
): HabitualWindow | undefined => {
  const recent = nights.filter(
    (night) =>
      differenceInCalendarDays(now, new Date(night.startDate)) <= daysBack
  )

  const preferred = recent.filter((night) => night.value === Value.Asleep)
  const samples =
    preferred.length > 0
      ? preferred
      : recent.filter((night) => night.value === Value.InBed)

  if (samples.length === 0) {
    return undefined
  }

  // Group samples into nights keyed by the calendar day their midpoint's
  // "noon-shifted" time falls on, then take first start / last end per night.
  const byNight = new Map<string, { start: Date; end: Date }>()
  for (const sample of samples) {
    const start = new Date(sample.startDate)
    const end = new Date(sample.endDate)
    // Sleep-day key in local time: shifting the end by +12h maps every
    // segment of one night (pre- and post-midnight) onto the same date.
    const key = format(addHours(end, 12), 'yyyy-MM-dd')
    const existing = byNight.get(key)
    if (!existing) {
      byNight.set(key, { start, end })
    } else {
      if (start < existing.start) existing.start = start
      if (end > existing.end) existing.end = end
    }
  }

  const nightsGrouped = [...byNight.values()]
  const bedtimes = nightsGrouped.map((n) => toMinutesFromNoon(n.start))
  const wakes = nightsGrouped.map((n) => toMinutesFromNoon(n.end))

  return {
    bedtimeMinutes: fromNoonToMinutesFromMidnight(median(bedtimes)),
    wakeMinutes: fromNoonToMinutesFromMidnight(median(wakes)),
    sampleCount: nightsGrouped.length
  }
}

export const formatMinutes = (minutesFromMidnight: number): string => {
  const total =
    ((Math.round(minutesFromMidnight) % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
    MINUTES_PER_DAY
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}
