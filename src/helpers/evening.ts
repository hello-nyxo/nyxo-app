import {
  addDays,
  differenceInCalendarDays,
  format,
  parseISO,
  subDays
} from 'date-fns'
import type { BedtimeTarget } from './bedtime'
import type { Routine } from '@reducers/routine'
import { eveningOf } from './routine'
import {
  isRecordedSleepNight,
  minutesFromNoon,
  type SleepNight
} from './sleep/consistency'

export const dayKey = (date: Date) => format(date, 'yyyy-MM-dd')
export const targetKey = (target: BedtimeTarget) =>
  dayKey(eveningOf(target.bedtime))
export type CheckIn = { at: number; goal: number }
export type Experiment = { start: string; habit: Routine }

export const minutesLeft = (end: Date, now: Date) =>
  Math.max(0, Math.ceil((end.valueOf() - now.valueOf()) / 60000))

// Use the original wake time as a hard boundary even across a DST change.
export function wakeFor(bed: Date, minutes: number) {
  const at = new Date(bed)
  at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return at > bed ? at : addDays(at, 1)
}

export function experimentDay(test: Experiment | undefined, date: Date) {
  if (!test) return 0
  const days = differenceInCalendarDays(date, parseISO(test.start)) + 1
  return days >= 1 && days <= 7 ? days : 0
}

export function experimentCount(
  test: Experiment,
  completed: Record<string, Routine>,
  through: Date
) {
  return Object.entries(completed).filter(
    ([date, habit]) =>
      habit === test.habit &&
      date <= dayKey(through) &&
      experimentDay(test, parseISO(date))
  ).length
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length

// Anchor sleep onset to its evening. Never infer a user's decision to go to
// bed from HealthKit sleep onset. Only use completed nights with sleep data.
export function sleepPattern(nights: SleepNight[], today: Date) {
  const observations = nights.flatMap((n) => {
    if (!isRecordedSleepNight(n, today)) return []
    const time = new Date(n.sleepStart)
    const evening = eveningOf(time)
    const age = differenceInCalendarDays(today, evening)
    if (age < 1 || age > 30) return []
    return [{ evening, offset: minutesFromNoon(time) }]
  })
  if (observations.length < 5) return
  const usual = Math.round(mean(observations.map((o) => o.offset)))
  const spread = Math.round(
    mean(observations.map((o) => Math.abs(o.offset - usual)))
  )
  const latest = Array.from({ length: 7 }, (_, index) => {
    const group = observations.filter((o) => o.evening.getDay() === index)
    const rest = observations.filter((o) => o.evening.getDay() !== index)
    if (group.length < 3 || rest.length < 5) return
    const delay = Math.round(
      mean(group.map((o) => o.offset)) - mean(rest.map((o) => o.offset))
    )
    if (delay < 25) return
    return { day: group[0].evening, count: group.length, delay }
  }).sort((a, b) => (b?.delay ?? 0) - (a?.delay ?? 0))[0]
  return {
    count: observations.length,
    usual: (usual + 720) % 1440,
    spread,
    latest
  }
}

// Lights-out goals are frozen at the time of check-in. Missing days stay unknown.
export function reviewWeek(
  anchor: Date,
  completed: Record<string, Routine>,
  checks: Record<string, CheckIn>,
  back = 0
) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(anchor, back + 6 - i)
    const key = dayKey(date)
    const check = checks[key]
    return {
      date,
      habit: completed[key],
      late: check
        ? Math.max(0, Math.floor((check.at - check.goal) / 60000))
        : undefined
    }
  })
  const marked = days.filter((d) => d.habit).length
  const observed = days.flatMap((d) => (d.late === undefined ? [] : [d.late]))
  return {
    days,
    marked,
    logged: observed.length,
    onTime: observed.filter((minutes) => minutes === 0).length,
    delay: observed.length ? Math.round(mean(observed)) : undefined
  }
}

export function suggestion(
  pattern: ReturnType<typeof sleepPattern>,
  week: ReturnType<typeof reviewWeek>
) {
  if (week.logged >= 3 && (week.delay ?? 0) >= 15) return 'phone'
  if (pattern?.latest) return 'list'
  if (pattern && pattern.spread >= 30) return 'lights'
  if (week.marked >= 4) return 'keep'
  return 'read'
}

export function playbook(
  anchor: Date,
  completed: Record<string, Routine>,
  checks: Record<string, CheckIn>
) {
  const records = Object.entries(completed).filter(([key]) => {
    const age = differenceInCalendarDays(anchor, parseISO(key))
    return age >= 0 && age < 28
  })
  const options = [...new Set(records.map(([, habit]) => habit))]
    .map((habit) => {
      const tries = records.filter(([, h]) => h === habit)
      const withTime = tries.flatMap(([key]) =>
        checks[key] ? [checks[key]] : []
      )
      return {
        habit,
        tries: tries.length,
        logged: withTime.length,
        onTime: withTime.filter((c) => c.at <= c.goal + 59999).length
      }
    })
    .sort((a, b) => b.tries - a.tries)
  return options
}

// A small, descriptive comparison only. Compare the same kind of observation
// on both sides: one habit plus a lights-out tap, never missing nights.
export function compareHabits(options: ReturnType<typeof playbook>) {
  const eligible = options.filter((row) => row.logged >= 3)
  if (eligible.length < 2) return
  const sorted = eligible
    .slice()
    .sort((a, b) => b.onTime / b.logged - a.onTime / a.logged)
  const [first, second] = sorted
  if (first.onTime / first.logged <= second.onTime / second.logged) return
  const others = sorted.slice(1)
  return {
    first,
    otherOnTime: others.reduce((sum, row) => sum + row.onTime, 0),
    otherLogged: others.reduce((sum, row) => sum + row.logged, 0)
  }
}
