import { zoneOffsetReader, type Trip } from './jetlag'
import cities from '../data/globe-cities.json'
import zones from '../data/globe-zones.json'

export const minute = 60000
export const day = 1440 * minute
export type Coordinate = readonly [number, number]
export type Offset = (time: number) => number

function locate(
  table: Record<string, number[]>,
  key?: string
): Coordinate | undefined {
  const pair = key && table[key]
  return pair && pair.length === 2 ? [pair[0], pair[1]] : undefined
}
export function routeFor(
  trip: Pick<Trip, 'homeTimeZone' | 'destination' | 'timeZone'>
) {
  return {
    origin: locate(zones, trip.homeTimeZone),
    destination:
      locate(cities, trip.destination) ?? locate(zones, trip.timeZone)
  }
}

function offset(zone: string | undefined, fallback: number): Offset {
  if (!zone) return () => fallback
  try {
    return zoneOffsetReader(zone)
  } catch {
    return () => fallback
  }
}

/** UTC offsets in minutes, read at any instant, for both ends of a trip. */
export const tripZones = (trip: Trip) => ({
  home: offset(trip.homeTimeZone, trip.homeOffsetMinutes),
  away: offset(trip.timeZone, trip.destOffsetMinutes)
})

/** The instant a wall clock shows a date and minutes past its midnight. */
export function instant(date: string, minutes: number, at: Offset) {
  const wall = Date.parse(date + 'T00:00:00Z') + minutes * minute
  const a = wall - at(wall - day) * minute
  const b = wall - at(wall + day) * minute
  // Prefer the earlier occurrence of a repeated hour. Move a nonexistent
  // spring-forward time forward by the size of the gap.
  const valid = [a, b].filter((t) => t + at(t) * minute === wall)
  return valid.length ? Math.min(...valid) : Math.max(a, b)
}

export function face(time: number, at: Offset) {
  const iso = new Date(time + at(time) * minute).toISOString()
  return { date: iso.slice(0, 10), clock: iso.slice(11, 16) }
}

export const nextDate = (date: string, count = 1) =>
  new Date(Date.parse(date + 'T00:00:00Z') + count * day)
    .toISOString()
    .slice(0, 10)

export function homeZone() {
  return locate(zones, Intl.DateTimeFormat().resolvedOptions().timeZone)
}
