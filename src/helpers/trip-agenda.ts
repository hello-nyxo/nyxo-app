import { type ShiftPlan, type Trip } from './jetlag'
import { sun } from './daylight'
import {
  face,
  instant,
  minute,
  nextDate,
  routeFor,
  tripZones,
  type Coordinate,
  type Offset
} from './trip-clock'

export type CueKind = 'sleep' | 'meal' | 'light' | 'dim' | 'caffeine'
export type Cue = {
  kind: CueKind
  start: number
  end: number
  /** The middle of the cue falls between take-off and landing */
  onboard: boolean
  /** Bright light is due but the sun is down, so lamps have to do */
  lamp?: boolean
  meal?: 'breakfast' | 'meal' | 'dinner'
}
export type Leg = {
  /** yyyy-MM-dd the leg is planned for. The travel leg uses the arrival day. */
  date: string
  phase: 'home' | 'travel' | 'away'
  /** A leg runs from waking up to the end of the night that follows */
  start: number
  end: number
  night: Span
  cues: Cue[]
}
export type Flight = { departure: number; landing: number }
export type Agenda = {
  flight: Flight
  legs: Leg[]
  zones: { home: Offset; away: Offset }
  /** UTC offset of the traveller's body clock, in minutes */
  body: Offset
  /** Share of the time difference the body has covered, 0-1 */
  adjusted: (time: number) => number
}
type Span = { start: number; end: number }

const LANDING = 14 * 60
const earth = 6371
const rad = Math.PI / 180

/** Great-circle time at airliner speed, plus climb and approach. */
export function flightMinutes(from?: Coordinate, to?: Coordinate) {
  if (!from || !to) return 8 * 60
  const cos =
    Math.sin(from[0] * rad) * Math.sin(to[0] * rad) +
    Math.cos(from[0] * rad) *
      Math.cos(to[0] * rad) *
      Math.cos((to[1] - from[1]) * rad)
  const km = earth * Math.acos(Math.max(-1, Math.min(1, cos)))
  return Math.max(45, Math.round(((km / 850) * 60 + 40) / 5) * 5)
}

/**
 * Resolve the wall clocks on a ticket to instants. Without a departure time,
 * count back from landing. Otherwise use the latest take-off with that clock
 * time that still leaves enough hours in the air.
 */
export function flightFrom(
  trip: Trip,
  landingClock = LANDING,
  departureClock?: number
): Flight {
  const { home, away } = tripZones(trip)
  const { origin, destination } = routeFor(trip)
  const landing = instant(trip.arrivalDate, landingClock, away)
  const minutes = flightMinutes(origin, destination)
  if (departureClock === undefined)
    return { departure: landing - minutes * minute, landing }
  const latest = landing - minutes * 0.8 * minute
  let date = face(latest, home).date
  while (instant(date, departureClock, home) > latest) date = nextDate(date, -1)
  return { departure: instant(date, departureClock, home), landing }
}

export function flightFor(trip: Trip): Flight {
  const departure = Date.parse(trip.flight?.departure ?? '')
  const landing = Date.parse(trip.flight?.landing ?? '')
  return departure < landing ? { departure, landing } : flightFrom(trip)
}

const cut = (spans: Span[], hole: Span) =>
  spans.flatMap((s) =>
    hole.end <= s.start || hole.start >= s.end
      ? [s]
      : [
          { start: s.start, end: hole.start },
          { start: hole.end, end: s.end }
        ].filter((part) => part.end > part.start)
  )

/**
 * Turn the nightly shift plan into what to do and when. Every cue hangs off
 * planned sleep, which already walks towards the destination: meals follow
 * the shifted day, and light sits on the side of sleep that pulls the body
 * clock the right way.
 */
export function buildAgenda(
  trip: Trip,
  plan: ShiftPlan,
  goalBed: number,
  goalWake: number
): Agenda | undefined {
  if (!plan.days.length) return undefined
  const zones = tripZones(trip)
  const { home, away } = zones
  const flight = flightFor(trip)
  const { departure, landing } = flight
  const { origin, destination } = routeFor(trip)
  const sign = plan.direction === 'advance' ? -1 : 1
  const asleep = (goalWake - goalBed + 1440) % 1440 || 1440
  // An evening keeps its date when the goal is after midnight.
  const evening = goalBed < 720 ? goalBed + 1440 : goalBed

  const nights: (Span & { date: string; shift: number })[] = []
  const add = (date: string, at: Offset, shift: number, residual: number) => {
    const start = instant(date, evening, at) + residual * minute
    nights.push({ date, start, end: start + asleep * minute, shift })
  }
  const departs = face(departure, home).date
  const travel = departs < trip.arrivalDate ? departs : trip.arrivalDate
  const first = plan.days[0].date < travel ? plan.days[0].date : travel
  let shift = 0
  for (
    let date = nextDate(first, -2);
    instant(date, evening, home) < landing;
    date = nextDate(date)
  ) {
    const planned = plan.days.find((d) => d.date === date)
    if (planned && date < trip.arrivalDate) shift = planned.shiftSoFarMinutes
    add(date, home, shift, sign * shift)
  }
  const arrived = plan.days.filter((d) => d.date >= trip.arrivalDate)
  arrived.forEach((d, i) => {
    const residual = sign * d.shiftSoFarMinutes + plan.deltaMinutes
    const start = instant(d.date, evening, away) + residual * minute
    // Across the date line both calendars can describe the same night.
    if (i === 0)
      while (
        nights.length &&
        nights[nights.length - 1].start > start - 12 * 60 * minute
      )
        nights.pop()
    add(d.date, away, d.shiftSoFarMinutes, residual)
  })

  const onboard = ({ start, end }: Span) => {
    const middle = (start + end) / 2
    return middle > departure && middle < landing
  }
  const sunUp = (time: number) => {
    const share = Math.max(
      0,
      Math.min(1, (time - departure) / (landing - departure))
    )
    const place = share < 0.5 ? origin : destination
    if (!place) return true
    return sun(time, place[0], place[1]).height > -1
  }
  const cues: Cue[] = []
  const push = (kind: CueKind, start: number, end: number, extra = {}) => {
    // Clocks change at take-off, so no cue spans it.
    if (start < departure && end > departure) {
      push(kind, start, departure, extra)
      push(kind, departure, end, extra)
    } else if (end > start)
      cues.push({
        kind,
        start,
        end,
        onboard: onboard({ start, end }),
        ...extra
      })
  }
  // Nobody sleeps through check-in, take-off, landing or passport control.
  const airports = [
    { start: departure - 150 * minute, end: departure + 40 * minute },
    { start: landing - 40 * minute, end: landing + 90 * minute }
  ]
  nights.forEach((night, i) => {
    airports
      .reduce(cut, [night])
      .filter((s) => s.end - s.start >= 45 * minute)
      .forEach((s) => push('sleep', s.start, s.end))
    const next = nights[i + 1]
    if (!next) return
    const wake = night.end
    const bed = next.start
    push('caffeine', wake, bed - 480 * minute)
    const [light, dim] =
      plan.direction === 'advance'
        ? [
            [wake + 15 * minute, wake + 135 * minute],
            [bed - 150 * minute, bed]
          ]
        : [
            [bed - 180 * minute, bed - 60 * minute],
            [wake, wake + 120 * minute]
          ]
    push('light', light[0], light[1], {
      lamp: !sunUp((light[0] + light[1]) / 2)
    })
    push('dim', dim[0], dim[1])

    const breakfast = wake + 45 * minute
    const dinner = bed - 225 * minute
    const count = Math.max(1, Math.round((dinner - breakfast) / (300 * minute)))
    let previous = -Infinity
    for (let n = 0; n <= count; n++) {
      let start = breakfast + ((dinner - breakfast) * n) / count
      for (const [a, b] of [
        [departure - 45 * minute, departure + 60 * minute],
        [landing - 60 * minute, landing + 60 * minute]
      ])
        if (start > a && start < b) start = b
      start = Math.round(start / (5 * minute)) * 5 * minute
      if (start - previous < 120 * minute || start + 45 * minute > bed) continue
      previous = start
      push('meal', start, start + 45 * minute, {
        meal: n === 0 ? 'breakfast' : n === count ? 'dinner' : 'meal'
      })
    }
  })
  cues.sort((a, b) => a.start - b.start || a.end - b.end)

  const legs: Leg[] = []
  const landed = nights.length - arrived.length
  nights.forEach((night, i) => {
    const { date } = night
    const before = i < landed
    // A night that take-off interrupts belongs to the travel day.
    if (before && (date < plan.days[0].date || night.end > departure)) return
    const awake = nights
      .slice(0, i)
      .filter((n, k) => k >= landed || n.end <= departure)
      .pop()
    const start = awake?.end ?? departure - 180 * minute
    legs.push({
      date,
      phase: before ? 'home' : i === landed ? 'travel' : 'away',
      start,
      end: night.end,
      night,
      cues: cues.filter((c) => c.end > start && c.start < night.end)
    })
  })

  const shiftAt = (time: number) => {
    let done = 0
    for (const night of nights) if (time >= night.start) done = night.shift
    return done
  }
  return {
    flight,
    legs,
    zones,
    body: (time) => trip.homeOffsetMinutes - sign * shiftAt(time),
    adjusted: (time) => shiftAt(time) / Math.abs(plan.deltaMinutes)
  }
}

const rank: CueKind[] = ['sleep', 'meal', 'light', 'dim', 'caffeine']

/** Everything due at an instant, most important first. */
export const cuesAt = (cues: Cue[], time: number) =>
  cues
    .filter((c) => time >= c.start && time < c.end)
    .sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind))

/** Where the plane is along its route: 0 at home, 1 at the destination. */
export const flown = ({ departure, landing }: Flight, time: number) =>
  Math.max(0, Math.min(1, (time - departure) / (landing - departure)))

/** Clock to read a cue by: home until take-off, the destination after. */
export const localOffset = ({ flight, zones }: Agenda, time: number) =>
  time <= flight.departure ? zones.home : zones.away
