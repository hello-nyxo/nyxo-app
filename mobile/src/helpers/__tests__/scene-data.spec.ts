import { face, instant, nextDate, routeFor, tripZones } from '../trip-clock'
import type { Trip } from '../jetlag'
import { readingAt, timeAt } from '../sleep/replay'
import { exampleRecaps } from '../sleep/recap-example'
import { DESTINATIONS } from '../../data/destinations'

const minute = 60000
const base: Trip = {
  id: 'example',
  destination: 'Tokyo',
  timeZone: 'Asia/Tokyo',
  arrivalDate: '2026-03-30',
  daysBeforeShift: 2,
  homeTimeZone: 'Europe/Amsterdam',
  homeOffsetMinutes: 120,
  destOffsetMinutes: 540,
  createdAt: '2026-03-22T12:00:00Z'
}
const { home, away } = tripZones(base)
const both = (time: number, zones = { home, away }) => ({
  home: face(time, zones.home),
  destination: face(time, zones.away)
})

describe('two local clocks', () => {
  it('distinguishes cities sharing a time zone and matches every bundled destination', () => {
    for (const entry of DESTINATIONS) {
      const coords = routeFor({
        ...base,
        destination: entry.city,
        timeZone: ''
      }).destination
      expect(coords).toBeDefined()
      expect(Math.abs(coords![0])).toBeLessThanOrEqual(90)
      expect(Math.abs(coords![1])).toBeLessThanOrEqual(180)
    }
    expect(
      routeFor({ ...base, destination: 'Boston' }).destination
    ).not.toEqual(routeFor({ ...base, destination: 'New York' }).destination)
  })
  it('tracks a local midnight and a different calendar day at destination', () => {
    expect(both(instant('2026-03-28', 1350, home))).toEqual({
      home: { clock: '22:30', date: '2026-03-28' },
      destination: { clock: '06:30', date: '2026-03-29' }
    })
    expect(both(instant('2026-03-30', 30, away))).toEqual({
      home: { clock: '17:30', date: '2026-03-29' },
      destination: { clock: '00:30', date: '2026-03-30' }
    })
  })
  it('skips the missing spring hour and preserves both repeated autumn hours', () => {
    const length = (date: string) =>
      (instant(nextDate(date), 0, home) - instant(date, 0, home)) / minute
    expect(length('2026-03-29')).toBe(1380)
    const spring = instant('2026-03-29', 0, home)
    expect(face(spring + 119 * minute, home).clock).toBe('01:59')
    expect(face(spring + 120 * minute, home).clock).toBe('03:00')
    expect(face(instant('2026-03-29', 150, home), home).clock).toBe('03:30')
    expect(length('2026-10-25')).toBe(1500)
    const fall = instant('2026-10-25', 150, home)
    expect(face(fall, home).clock).toBe('02:30')
    expect(face(fall + 60 * minute, home).clock).toBe('02:30')
    expect(face(fall + 60 * minute, away)).not.toEqual(face(fall, away))
  })
  it('handles the international date line without using the folded shift', () => {
    const zones = tripZones({
      ...base,
      homeTimeZone: 'Pacific/Honolulu',
      timeZone: 'Pacific/Auckland'
    })
    expect(both(instant('2026-03-30', 1320, zones.away), zones).home).toEqual({
      date: '2026-03-29',
      clock: '23:00'
    })
  })
  it('supports older trips that store only an offset for home', () => {
    const zones = tripZones({
      ...base,
      homeTimeZone: undefined,
      homeOffsetMinutes: 330
    })
    const time = instant('2026-03-28', 600, zones.home)
    expect(both(time, zones).destination.clock).toBe('13:30')
  })
})

describe('selected time on chart and replay', () => {
  const night = {
    ...exampleRecaps(new Date(2026, 11, 21, 10))[0],
    start: 0,
    end: 70 * minute + 300,
    segments: [
      { start: 0, end: 30 * minute, stage: 'core' as const },
      { start: 30 * minute, end: 30 * minute + 8500, stage: 'awake' as const },
      { start: 55 * minute, end: 70 * minute + 300, stage: 'asleep' as const }
    ],
    pulse: [
      { time: 35 * minute, value: 62 },
      { time: 25 * minute, value: 50 }
    ]
  }
  it('preserves a brief awakening and a gap in stage coverage', () => {
    expect(readingAt(night, 30 * minute).segment?.stage).toBe('awake')
    expect(readingAt(night, 30 * minute + 8500).segment).toBeUndefined()
    expect(readingAt(night, 60 * minute).segment?.stage).toBe('asleep')
  })
  it('clamps across endpoints and half-open intervals', () => {
    expect(timeAt(night, -0.5)).toBe(night.start)
    expect(timeAt(night, 1)).toBe(night.end - 1)
    expect(readingAt(night, night.end)).toEqual({})
  })
  it('uses the nearest pulse within five minutes and skips missing samples', () => {
    expect(readingAt(night, 30 * minute).pulse?.value).toBe(50)
    expect(readingAt(night, 31 * minute).pulse?.value).toBe(62)
    expect(readingAt(night, 40 * minute + 1).pulse).toBeUndefined()
    expect(
      readingAt({ ...night, pulse: [] }, 31 * minute).pulse
    ).toBeUndefined()
  })
})
