import type { Coordinate } from './trip-clock'

// The six light layers authored in art/sky/valley.py, in file order.
export const moments = [
  'night',
  'dawn',
  'sunrise',
  'day',
  'sunset',
  'dusk'
] as const

const rad = Math.PI / 180
const dayMs = 86400000

const clamp = (v: number) => {
  'worklet'
  return Math.max(0, Math.min(1, v))
}
const smooth = (a: number, b: number, v: number) => {
  'worklet'
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/**
 * Sun height in degrees and hour angle (-180 to 180, zero at solar noon).
 * A compact NOAA approximation, within half a degree of the published tables.
 */
export function sun(time: number, lat: number, lon: number) {
  'worklet'
  const d = time / dayMs - 10957.5
  const g = (357.529 + 0.98560028 * d) * rad
  const q = 280.459 + 0.98564736 * d
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const tilt = 23.439 * rad
  const declination = Math.asin(Math.sin(tilt) * Math.sin(l))
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)) / rad
  const sidereal = 280.46062 + 360.98564737 * d + lon
  const turn = (((sidereal - ascension + 180) % 360) + 360) % 360
  const hour = turn - 180
  const height =
    Math.asin(
      Math.sin(lat * rad) * Math.sin(declination) +
        Math.cos(lat * rad) * Math.cos(declination) * Math.cos(hour * rad)
    ) / rad
  return { height, hour }
}

/**
 * Everything the landscape needs: six layer weights that add up to one, then
 * sun x, y and strength, then moon x, y and strength, in card points.
 */
export function daylight(time: number, lat: number, lon: number): number[] {
  'worklet'
  const { height, hour } = sun(time, lat, lon)
  const night = 1 - smooth(-15, -7, height)
  const day = smooth(3, 13, height)
  const low = smooth(-5, 1.5, height)
  const twilight = (1 - night) * (1 - low)
  const golden = low * (1 - day)
  // Morning becomes evening gradually around noon, and back around
  // midnight, so a low winter sun or a
  // white night never jumps from one palette to the other.
  const evening = smooth(-25, 25, hour)
  const late = 1 - smooth(155, 180, Math.abs(hour))
  const pm = 0.5 + (evening - 0.5) * late
  const sunX = 292 + 46 * Math.sin(hour * rad)
  const sunY = 126 - 88 * smooth(-1, 38, height) + 60 * smooth(0, -7, height)
  // Artistic moon path, opposite the sun. It is not an ephemeris.
  const opposite = hour > 0 ? hour - 180 : hour + 180
  const rise = smooth(3, -13, height)
  return [
    night,
    twilight * (1 - pm),
    golden * (1 - pm),
    day,
    golden * pm,
    twilight * pm,
    sunX,
    sunY,
    smooth(-7, -1, height),
    284 + 44 * Math.sin(opposite * rad),
    150 - 104 * rise,
    smooth(1, -5, height)
  ]
}

/** The moment that is most visible, for labels and accessibility. */
export function momentOf(light: number[]) {
  let best = 0
  for (let i = 1; i < 6; i++) if (light[i] > light[best]) best = i
  return moments[best]
}

/** Without a known zone, assume 45° north and read longitude off the clock. */
export function placeFor(zone: Coordinate | undefined, now: Date): Coordinate {
  return zone ?? [45, -now.getTimezoneOffset() / 4]
}
