import { buildShiftPlan, type Trip } from '../jetlag'
import {
  buildAgenda,
  cuesAt,
  flightFor,
  flightFrom,
  flightMinutes,
  flown,
  localOffset,
  type Cue
} from '../trip-agenda'
import { face, minute } from '../trip-clock'

const hour = 60 * minute
const BED = 1350
const WAKE = 420
const make = (
  homeTimeZone: string,
  homeOffsetMinutes: number,
  destination: string,
  timeZone: string,
  destOffsetMinutes: number,
  extra: Partial<Trip> = {}
): Trip => ({
  id: 'example',
  homeTimeZone,
  homeOffsetMinutes,
  destination,
  timeZone,
  destOffsetMinutes,
  arrivalDate: '2026-12-10',
  daysBeforeShift: 2,
  createdAt: '2026-12-01T00:00:00Z',
  ...extra
})
const trips = {
  tokyo: make('Europe/Helsinki', 120, 'Tokyo', 'Asia/Tokyo', 540),
  newYork: make('Europe/Helsinki', 120, 'New York', 'America/New_York', -300),
  sydney: make('Pacific/Honolulu', -600, 'Sydney', 'Australia/Sydney', 660),
  honolulu: make('Australia/Sydney', 660, 'Honolulu', 'Pacific/Honolulu', -600),
  losAngeles: make(
    'Australia/Sydney',
    660,
    'Los Angeles',
    'America/Los_Angeles',
    -480
  ),
  unprepared: make('Europe/Helsinki', 120, 'Tokyo', 'Asia/Tokyo', 540, {
    daysBeforeShift: 0
  })
}
const build = (trip: Trip, bed = BED, wake = WAKE) =>
  buildAgenda(trip, buildShiftPlan(trip, bed, wake), bed, wake)!
const all = (trip: Trip, bed = BED, wake = WAKE) => [
  ...new Set(build(trip, bed, wake).legs.flatMap((l) => l.cues))
]
const of = (cues: Cue[], kind: Cue['kind']) =>
  cues.filter((c) => c.kind === kind)

describe('flight times', () => {
  it('estimates a plausible duration from the route', () => {
    const tokyo = flightMinutes([60.17, 24.97], [35.68, 139.75])
    expect(tokyo).toBeGreaterThan(9 * 60)
    expect(tokyo).toBeLessThan(11 * 60)
  })
  it('resolves an overnight departure to the previous day', () => {
    const flight = flightFrom(trips.tokyo, 13 * 60, 17 * 60 + 45)
    expect(new Date(flight.departure).toISOString()).toBe(
      '2026-12-09T15:45:00.000Z'
    )
    expect(new Date(flight.landing).toISOString()).toBe(
      '2026-12-10T04:00:00.000Z'
    )
  })
  it('leaves after it lands on the calendar when crossing the date line', () => {
    const { departure, landing } = flightFrom(trips.losAngeles, 6 * 60, 600)
    expect(landing).toBeGreaterThan(departure)
    expect(landing - departure).toBeLessThan(24 * hour)
  })
  it('falls back to an estimate for older or damaged trips', () => {
    const flight = flightFrom(trips.tokyo)
    expect(flightFor(trips.tokyo)).toEqual(flight)
    expect(
      flightFor({
        ...trips.tokyo,
        flight: { departure: 'x', landing: '2026-12-10T04:00:00Z' }
      })
    ).toEqual(flight)
  })
})

describe.each(Object.entries(trips))('agenda for %s', (_name, trip) => {
  const agenda = build(trip)
  const cues = all(trip)
  it('covers the whole trip without gaps between legs', () => {
    agenda.legs.forEach((leg, i) => {
      expect(leg.end).toBeGreaterThan(leg.start)
      if (i) expect(leg.start).toBe(agenda.legs[i - 1].end)
    })
    const travel = agenda.legs.filter((l) => l.phase === 'travel')
    expect(travel).toHaveLength(1)
    expect(agenda.flight.departure).toBeGreaterThanOrEqual(travel[0].start)
    expect(agenda.flight.landing).toBeLessThanOrEqual(travel[0].end)
  })
  it('gives every day the night that its plan promises', () => {
    const plan = buildShiftPlan(trip, BED, WAKE)
    for (const { date, phase, night } of agenda.legs) {
      const at = phase === 'home' ? agenda.zones.home : agenda.zones.away
      const promised = plan.days.find((d) => d.date === date)
      expect(promised).toBeDefined()
      const [hours, minutes] = face(night.start, at).clock.split(':')
      expect(Number(hours) * 60 + Number(minutes)).toBe(
        promised!.bedtimeMinutes
      )
    }
  })
  it('never plans two sleeps, or a meal during sleep, at once', () => {
    const busy = cues
      .filter((c) => c.kind === 'sleep' || c.kind === 'meal')
      .sort((a, b) => a.start - b.start)
    busy.forEach((c, i) => {
      if (i) expect(c.start).toBeGreaterThanOrEqual(busy[i - 1].end)
    })
  })
  it('keeps sleep and meals clear of take-off and landing', () => {
    for (const time of [agenda.flight.departure, agenda.flight.landing])
      expect(
        cuesAt(cues, time).filter((c) => ['sleep', 'meal'].includes(c.kind))
      ).toEqual([])
  })
  it('never leaves more than a long day between sleeps', () => {
    const sleeps = of(cues, 'sleep')
    sleeps.forEach((s, i) => {
      if (i) expect(s.start - sleeps[i - 1].end).toBeLessThan(24 * hour)
    })
  })
  it('finishes on the goal bedtime, fully adjusted, in destination time', () => {
    const last = of(cues, 'sleep').pop()!
    expect(face(last.start, agenda.zones.away).clock).toBe('22:30')
    expect(agenda.adjusted(last.start)).toBe(1)
    expect(face(last.start, agenda.body).clock).toBe('22:30')
  })
})

describe('cue placement', () => {
  it('puts light after sleep going east and before sleep going west', () => {
    const after = (trip: Trip) => {
      const cues = all(trip)
      const light = of(cues, 'light')[1]
      const wake = of(cues, 'sleep')
        .filter((s) => s.end <= light.start)
        .pop()!
      return (light.start - wake.end) / hour
    }
    expect(after(trips.tokyo)).toBeLessThan(1)
    expect(after(trips.newYork)).toBeGreaterThan(8)
  })
  it('ends dinner three hours before bed and coffee eight hours before', () => {
    const { legs } = build(trips.tokyo)
    const cues = legs[legs.length - 1].cues
    const bed = of(cues, 'sleep').pop()!.start
    expect(of(cues, 'meal').pop()!.end).toBe(bed - 3 * hour)
    expect(of(cues, 'caffeine').pop()!.end).toBe(bed - 8 * hour)
  })
  it('asks for lamps when the light is due in the dark', () => {
    expect(of(all(trips.newYork), 'light').some((c) => c.lamp)).toBe(true)
  })
  it('reads every cue on one clock, splitting coffee at take-off', () => {
    const agenda = build(trips.newYork)
    const { departure } = agenda.flight
    const cues = all(trips.newYork)
    expect(cues.some((c) => c.start < departure && c.end > departure)).toBe(
      false
    )
    expect(localOffset(agenda, departure)).toBe(agenda.zones.home)
    expect(localOffset(agenda, departure + minute)).toBe(agenda.zones.away)
  })
  it('marks what happens in the air and moves the plane with time', () => {
    const { flight, legs } = build(trips.tokyo)
    const onboard = legs.flatMap((l) => l.cues).filter((c) => c.onboard)
    expect(onboard.length).toBeGreaterThan(0)
    expect(flown(flight, flight.departure - hour)).toBe(0)
    expect(flown(flight, (flight.departure + flight.landing) / 2)).toBe(0.5)
    expect(flown(flight, flight.landing + hour)).toBe(1)
  })
  it('supports a goal bedtime after midnight', () => {
    const agenda = build(trips.newYork, 30, 510)
    const nights = agenda.legs.map((l) => l.night)
    expect(face(nights[0].start, agenda.zones.home)).toEqual({
      date: '2026-12-09',
      clock: '02:00'
    })
  })
})
