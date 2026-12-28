import { addDays, differenceInCalendarDays, format } from 'date-fns'

export type Trip = {
  id: string
  destination: string
  timeZone: string
  /** yyyy-MM-dd of the arrival day, in destination time */
  arrivalDate: string
  /** How many days before arrival to start shifting (0-3) */
  daysBeforeShift: number
  homeTimeZone?: string
  homeOffsetMinutes: number
  destOffsetMinutes: number
  createdAt: string
  /** Take-off and landing instants, ISO. Older trips use an estimate. */
  flight?: { departure: string; landing: string }
}

export type LightHint = 'morning-light' | 'evening-light' | 'none'

export type ShiftDay = {
  date: string
  /** Target bedtime in the wall clock the user experiences that day */
  bedtimeMinutes: number
  wakeMinutes: number
  /** Minutes of total shift accomplished by the end of this day */
  shiftSoFarMinutes: number
  lightHint: LightHint
  caffeineCutoffMinutes: number
}

export type ShiftPlan = {
  direction: 'advance' | 'delay' | 'none'
  deltaMinutes: number
  days: ShiftDay[]
}

const MINUTES_PER_DAY = 24 * 60
/** Advancing the body clock (eastward) is harder than delaying it */
const ADVANCE_RATE = 60
const DELAY_RATE = 90

export const wrapMinutes = (minutes: number): number =>
  ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY

/**
 * UTC offset of an IANA time zone at a given instant, via Intl (no tz
 * database dependency — Hermes ships full Intl).
 */
export function zoneOffsetReader(timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
  return (time: number) => {
    const parts = formatter.formatToParts(time)
    const part = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value)
    const asUTC = Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour') % 24,
      part('minute')
    )
    // Intl output has minute precision. Drop the seconds from both instants.
    return asUTC / 60000 - Math.floor(time / 60000)
  }
}

export const getOffsetMinutes = (timeZone: string, date: Date = new Date()) =>
  zoneOffsetReader(timeZone)(date.valueOf())

/**
 * Normalized zone difference in minutes, positive = destination is ahead
 * (eastward travel), folded into [-12h, +12h].
 */
export const zoneDelta = (
  homeOffsetMinutes: number,
  destOffsetMinutes: number
): number => {
  let delta = destOffsetMinutes - homeOffsetMinutes
  while (delta > MINUTES_PER_DAY / 2) delta -= MINUTES_PER_DAY
  while (delta < -MINUTES_PER_DAY / 2) delta += MINUTES_PER_DAY
  return delta
}

/**
 * Build the day-by-day shift plan. Deterministic and explainable:
 * eastward advances bedtime up to 1 h/day, westward delays up to 1.5 h/day.
 * The walk starts `daysBeforeShift` days before arrival (home clock) and
 * continues at the destination until the full delta is absorbed. The days
 * before arrival count towards the shift.
 */
export const buildShiftPlan = (
  trip: Trip,
  goalBedtimeMinutes: number,
  goalWakeMinutes: number
): ShiftPlan => {
  const delta = zoneDelta(trip.homeOffsetMinutes, trip.destOffsetMinutes)

  // An hour or less is a DST-sized change — no plan needed.
  if (Math.abs(delta) <= 60) {
    return { direction: 'none', deltaMinutes: delta, days: [] }
  }

  const direction = delta > 0 ? 'advance' : 'delay'
  const rate = direction === 'advance' ? ADVANCE_RATE : DELAY_RATE
  const totalShift = Math.abs(delta)
  const shiftDaysNeeded = Math.ceil(totalShift / rate)

  const arrival = new Date(`${trip.arrivalDate}T12:00:00`)
  const start = addDays(arrival, -trip.daysBeforeShift)
  const days: ShiftDay[] = []

  for (
    let i = 0;
    i < Math.max(shiftDaysNeeded, trip.daysBeforeShift + 1);
    i += 1
  ) {
    const date = addDays(start, i)
    const shiftSoFar = Math.min(rate * (i + 1), totalShift)
    const beforeArrival = differenceInCalendarDays(date, arrival) < 0

    // In home-clock terms the target walks by shiftSoFar; the same UTC
    // instant read in the destination clock is offset by the zone delta.
    const signedShift = direction === 'advance' ? -shiftSoFar : shiftSoFar
    const wallShift = beforeArrival ? signedShift : signedShift + delta

    const bedtimeMinutes = wrapMinutes(goalBedtimeMinutes + wallShift)
    const wakeMinutes = wrapMinutes(goalWakeMinutes + wallShift)

    days.push({
      date: format(date, 'yyyy-MM-dd'),
      bedtimeMinutes,
      wakeMinutes,
      shiftSoFarMinutes: shiftSoFar,
      lightHint: direction === 'advance' ? 'morning-light' : 'evening-light',
      caffeineCutoffMinutes: wrapMinutes(bedtimeMinutes - 8 * 60)
    })
  }

  return { direction, deltaMinutes: delta, days }
}

/** The plan day covering a given date ("sleep day": the evening's date). */
export const planDayFor = (
  plan: ShiftPlan,
  date: Date
): ShiftDay | undefined => {
  const key = format(date, 'yyyy-MM-dd')
  return plan.days.find((day) => day.date === key)
}

export const planProgress = (
  plan: ShiftPlan,
  date: Date
): { day: number; totalDays: number } | undefined => {
  const index = plan.days.findIndex(
    (day) => day.date === format(date, 'yyyy-MM-dd')
  )
  if (index === -1) return undefined
  return { day: index + 1, totalDays: plan.days.length }
}

export const isPlanOver = (plan: ShiftPlan, date: Date): boolean => {
  if (plan.days.length === 0) return true
  const last = plan.days[plan.days.length - 1]
  return format(date, 'yyyy-MM-dd') > last.date
}
