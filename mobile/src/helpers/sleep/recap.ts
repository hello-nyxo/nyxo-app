import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns'
import { Night, SleepStage, Value } from '@typings/Sleepdata'
import { nightKey } from './consistency'

const minute = 60000
export type Segment = { start: number; end: number; stage: SleepStage }
export type Session = {
  date: string
  start: number
  end: number
  minutes: number
  segments: Segment[]
}
export type Vitals = {
  heart?: number
  hrv?: number
  temperature?: number
  breathing?: number
  exercise?: number
  pulse: { time: number; value: number }[]
}
export type Recap = Session & Vitals
export type Reading = { startDate: Date; endDate: Date; quantity: number }
export type Measures = Record<
  'heart' | 'hrv' | 'temperature' | 'breathing',
  readonly Reading[]
> & { exercise: Record<string, number> }

const mean = (vs: number[]) =>
  vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : undefined
const priority = (n: Night) =>
  n.value === Value.Awake ? 3 : n.stage && n.stage !== 'asleep' ? 2 : 1

// A broad "asleep" record from another device must not fill a Watch awakening.
// Resolve overlaps at their exact edges before reporting any durations.
export function resolveSamples(input: Night[]): Night[] {
  const events = new Map<number, { add: Night[]; remove: Night[] }>()
  const at = (t: number) => {
    let edge = events.get(t)
    if (!edge) {
      edge = { add: [], remove: [] }
      events.set(t, edge)
    }
    return edge
  }
  const output: Night[] = []
  for (const row of new Map(input.map((n) => [n.id, n])).values()) {
    const start = Date.parse(row.startDate),
      end = Date.parse(row.endDate)
    if (!(end > start)) continue
    if (row.value === Value.InBed) {
      output.push(row)
      continue
    }
    at(start).add.push(row)
    at(end).remove.push(row)
  }
  const active = new Set<Night>()
  const edges = [...events.keys()].sort((a, b) => a - b)
  for (const [i, start] of edges.entries()) {
    const edge = events.get(start)!
    edge.remove.forEach((n) => active.delete(n))
    edge.add.forEach((n) => active.add(n))
    const end = edges[i + 1]
    if (!active.size || !end) continue
    const row = [...active].sort(
      (a, b) => priority(b) - priority(a) || a.id.localeCompare(b.id)
    )[0]
    output.push({
      ...row,
      id: row.id + '-' + start,
      startDate: new Date(start).toISOString(),
      endDate: new Date(end).toISOString(),
      totalDuration: (end - start) / minute
    })
  }
  return output.sort(
    (a, b) => Date.parse(a.startDate) - Date.parse(b.startDate)
  )
}

// Assemble the bout before assigning a day. A late wake-up must not split
// consecutive Watch stages at noon or appear as tomorrow's sleep.
export function sessions(rows: Night[], now: Date): Session[] {
  const segments: Segment[] = []
  for (const n of rows) {
    const start = Date.parse(n.startDate)
    const end = Date.parse(n.endDate)
    if (n.value === Value.InBed || end > +now || !(start < end)) continue
    segments.push({
      start,
      end,
      stage: n.value === Value.Awake ? 'awake' : (n.stage ?? 'asleep')
    })
  }
  segments.sort((a, b) => a.start - b.start)
  const days = new Map<string, Session>()
  const today = format(now, 'yyyy-MM-dd')
  let first = 0
  while (first < segments.length) {
    const head = segments[first]
    if (head.stage === 'awake') {
      first++
      continue
    }
    let last = first
    let asleep = head.end - head.start
    for (let i = first + 1; i < segments.length; i++) {
      const segment = segments[i]
      if (segment.start - segments[last].end > 120 * minute) break
      if (segment.stage === 'awake') continue
      last = i
      asleep += segment.end - segment.start
    }
    const end = segments[last].end
    const wake = new Date(end)
    const minutes = Math.round(asleep / minute)
    const afternoon = wake.getHours() >= 12 && wake.getHours() < 20
    const date = afternoon ? format(wake, 'yyyy-MM-dd') : nightKey(wake)
    if (
      date <= today &&
      (!afternoon || minutes >= 120) &&
      minutes > (days.get(date)?.minutes ?? 0)
    ) {
      days.set(date, {
        date,
        start: head.start,
        end,
        minutes,
        segments: segments.slice(first, last + 1)
      })
    }
    first = last + 1
  }
  return [...days.values()].sort((a, b) => a.start - b.start)
}

// Carry the corrected day into history, trends and explicitly shared reports.
export function alignLateWakes(rows: Night[], bouts: Session[]) {
  const late = bouts.filter((b) => nightKey(new Date(b.end)) !== b.date)
  if (!late.length) return rows
  return rows.map((n) => {
    const start = Date.parse(n.startDate)
    const end = Date.parse(n.endDate)
    const bout = late.find((b) => start < b.end && end > b.start)
    return bout ? { ...n, morningDate: bout.date } : n
  })
}

export const exerciseDay = (date: string) =>
  format(subDays(parseISO(date), 1), 'yyyy-MM-dd')
export function summarize(session: Session, data: Measures): Recap {
  const { start, end } = session
  const within = (rows: readonly Reading[]) =>
    rows.filter(
      (r) =>
        +r.startDate >= start &&
        +r.startDate < end &&
        Number.isFinite(r.quantity) &&
        r.quantity > 0
    )
  const pulse = within(data.heart).map((r) => ({
    time: +r.startDate,
    value: r.quantity
  }))
  // A sleeping wrist sample may span the night, or be stamped at wake-up.
  const temperature = data.temperature.filter(
    (r) =>
      +r.endDate >= start && +r.startDate <= end && Number.isFinite(r.quantity)
  )
  return {
    ...session,
    pulse,
    heart: mean(pulse.map((r) => r.value)),
    hrv: mean(within(data.hrv).map((r) => r.quantity)),
    breathing: mean(within(data.breathing).map((r) => r.quantity)),
    temperature: mean(temperature.map((r) => r.quantity)),
    exercise: data.exercise[exerciseDay(session.date)]
  }
}

export type Metric = 'heart' | 'hrv' | 'temperature' | 'breathing' | 'minutes'
const comparable = (r: Recap) => r.minutes >= 120 && r.minutes <= 900
export function baseline(rows: Recap[], current: Recap, metric: Metric) {
  const values = rows
    .filter(
      (r) =>
        r.date < current.date &&
        comparable(r) &&
        differenceInCalendarDays(parseISO(current.date), parseISO(r.date)) <= 14
    )
    .flatMap((r) => r[metric] ?? [])
  return values.length >= 3
    ? { value: mean(values)!, count: values.length }
    : undefined
}

// Personal observations, not evidence that exercise caused a change.
export function compareActivity(rows: Recap[], date: string) {
  const paired = rows.filter(
    (r) =>
      r.date <= date &&
      differenceInCalendarDays(parseISO(date), parseISO(r.date)) < 28 &&
      comparable(r) &&
      r.exercise !== undefined
  )
  const group = (matches: (m: number) => boolean) => {
    const durations = paired
      .filter((r) => matches(r.exercise!))
      .map((r) => r.minutes)
    return {
      count: durations.length,
      minutes: durations.length >= 3 ? Math.round(mean(durations)!) : undefined
    }
  }
  const active = group((m) => m >= 30),
    light = group((m) => m < 30)
  return {
    active,
    light,
    delta:
      active.minutes !== undefined && light.minutes !== undefined
        ? active.minutes - light.minutes
        : undefined
  }
}
