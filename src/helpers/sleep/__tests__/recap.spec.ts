import { groupIntoSleepNights } from '../consistency'
import { formatHKSample } from '../health-kit-helper'
import {
  alignLateWakes,
  baseline,
  compareActivity,
  exerciseDay,
  resolveSamples,
  sessions,
  summarize
} from '../recap'
import { exampleRecaps } from '../recap-example'
const now = new Date('2026-12-21T11:00:00')
const d = (h: number) => new Date(2026, 11, 21, h)
const sample = (start: number, end: number, value: number) =>
  formatHKSample({
    uuid: [start, end, value].join(','),
    startDate: d(start),
    endDate: d(end),
    value
  })
const point = (h: number, quantity: number) => ({
  startDate: d(h),
  endDate: d(h),
  quantity
})
const data = exampleRecaps(now)
test('watch stages override generic sleep, duplicated and overlapping records count once', () => {
  const rows = resolveSamples([
    sample(-1, 7, 1),
    sample(0, 2, 4),
    sample(-1, 7, 0),
    sample(1, 2, 2),
    sample(4, 5, 5),
    sample(4, 5, 5)
  ])
  const [night] = sessions(rows, now)
  expect(night.minutes).toBe(420)
  expect(night.segments.map((s) => s.stage)).toEqual([
    'asleep',
    'deep',
    'awake',
    'asleep',
    'rem',
    'asleep'
  ])
  expect(night.date).toBe('2026-12-21')
})
test('separates an afternoon nap, leaves gaps blank and ignores future and in-bed-only records', () => {
  const rows = resolveSamples([
    sample(-9, -8, 1),
    sample(-1, 1, 1),
    sample(2, 7, 1),
    sample(8, 9, 0),
    sample(10, 12, 1)
  ])
  const [night] = sessions(rows, now)
  expect(night).toMatchObject({ start: +d(-1), end: +d(7), minutes: 420 })
  expect(night.segments).toHaveLength(2)
  expect(sessions([sample(0, 7, 0)], now)).toEqual([])
})
test('only overnight vitals contribute, accepts a spanning wrist reading and real zero exercise', () => {
  const [session] = sessions([sample(0, 7, 1)], now)
  const r = summarize(session, {
    heart: [point(-1, 150), point(0, 52), point(1, 56), point(7, 120)],
    hrv: [point(4, 46)],
    temperature: [{ ...point(-1, 35.8), endDate: d(7) }],
    breathing: [],
    exercise: { '2026-12-20': 0, '2026-12-21': 44 }
  })
  expect(r).toMatchObject({
    heart: 54,
    hrv: 46,
    temperature: 35.8,
    exercise: 0
  })
  expect(r.breathing).toBeUndefined()
  expect(r.pulse).toHaveLength(2)
  expect(exerciseDay('2026-01-01')).toBe('2025-12-31')
})
test('baselines use measured nights before this one only, with at least three readings', () => {
  expect(baseline(data, data[2], 'heart')).toBeUndefined()
  expect(baseline(data, data[3], 'heart')?.count).toBe(3)
  expect(baseline(data, data[26], 'hrv')?.count).toBe(14)
  expect(
    baseline(
      data.map((r, i) => (i === 17 ? { ...r, hrv: undefined } : r)),
      data[26],
      'hrv'
    )?.count
  ).toBe(13)
})
test('exercise excludes unknown activity, naps and future nights and waits for both groups', () => {
  const rows = data.map((r, i) => ({
    ...r,
    exercise: i === 2 ? undefined : i < 4 ? 30 : 0,
    minutes: i < 4 ? 450 : 410
  }))
  expect(compareActivity(rows, rows[5].date).delta).toBeUndefined()
  expect(compareActivity(rows, rows[6].date)).toEqual({
    active: { count: 3, minutes: 450 },
    light: { count: 3, minutes: 410 },
    delta: 40
  })
  rows[1].minutes = 60
  expect(compareActivity(rows, rows[6].date).delta).toBeUndefined()
})

test('an isolated afternoon nap does not become tomorrow’s morning recap', () => {
  expect(sessions([sample(-9, -8, 1)], now)).toEqual([])
})

test('elapsed minutes survive a clock change across midnight', () => {
  const startDate = new Date('2026-10-24T23:00:00+02:00')
  const endDate = new Date('2026-10-25T07:00:00+01:00')
  const night = formatHKSample({ uuid: 'fall', startDate, endDate, value: 1 })
  expect(sessions([night], now)[0].minutes).toBe(540)
})

test('late sleep across local noon retains every stage on the actual wake date', () => {
  const rows = resolveSamples([
    sample(6, 11, 3),
    sample(11, 12, 4),
    sample(12, 14, 5),
    sample(6, 14, 0)
  ])
  const results = sessions(rows, d(15))
  expect(results).toHaveLength(1)
  expect(results[0]).toMatchObject({ date: '2026-12-21', minutes: 480 })
  expect(groupIntoSleepNights(alignLateWakes(rows, results))).toMatchObject([
    { date: '2026-12-21', asleepMinutes: 480, inBedMinutes: 480 }
  ])
})
