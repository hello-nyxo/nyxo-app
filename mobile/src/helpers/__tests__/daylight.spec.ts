import { daylight, momentOf, sun } from '../daylight'

const at = (iso: string) => Date.parse(iso)
const helsinki = [60.17, 24.97] as const

it('matches published sun heights', () => {
  // Noon heights are 90 - latitude + declination.
  expect(sun(at('2026-06-21T10:22:00Z'), ...helsinki).height).toBeCloseTo(
    53.3,
    0
  )
  expect(sun(at('2026-12-21T10:18:00Z'), ...helsinki).height).toBeCloseTo(
    6.4,
    0
  )
  expect(sun(at('2026-03-20T12:07:00Z'), 0, 0).height).toBeGreaterThan(89)
  // Sunrise in Helsinki on 21 December is 09:24 local time.
  expect(
    Math.abs(sun(at('2026-12-21T07:24:00Z'), ...helsinki).height + 0.8)
  ).toBeLessThan(0.6)
})

it('walks through every moment in order', () => {
  const seen: string[] = []
  for (let m = 0; m < 1440; m += 10) {
    const now = momentOf(
      daylight(at('2026-03-20T00:00:00Z') + m * 60000, 45, 0)
    )
    if (seen[seen.length - 1] !== now) seen.push(now)
  }
  expect(seen).toEqual([
    'night',
    'dawn',
    'sunrise',
    'day',
    'sunset',
    'dusk',
    'night'
  ])
})

it('never jumps, including polar night, white nights and the equator', () => {
  for (const lat of [-78, -45, 0, 45, 60, 69, 78]) {
    for (const day of ['2026-06-21', '2026-09-22', '2026-12-21']) {
      let before: number[] | undefined
      for (let m = 0; m <= 1440; m += 5) {
        const light = daylight(at(day + 'T00:00:00Z') + m * 60000, lat, 25)
        const weights = light.slice(0, 6)
        expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6)
        expect(Math.min(...light)).toBeGreaterThanOrEqual(-1e-9)
        // The equatorial sun climbs 1.25° in five minutes, and the steepest
        // blend spans 6.5°, so anything above 0.3 would be a jump.
        if (before)
          weights.forEach((w, i) =>
            expect(Math.abs(w - before![i])).toBeLessThan(0.3)
          )
        // A disc may only cross the sky while it is out of sight.
        if (before && light[8] > 0.05)
          expect(Math.abs(light[6] - before[6])).toBeLessThan(6)
        if (before && light[11] > 0.05)
          expect(Math.abs(light[9] - before[9])).toBeLessThan(6)
        before = light
      }
    }
  }
})
