import { acceptsKey, isFreeWeek, nightAge, weekNumber } from '../access'
import { getWeeks, getLesson, hasReleaseCourse } from '../../data/coaching'

it('offers the introduction and all of week one only', () => {
  expect(getWeeks().map((w) => weekNumber(w.order))).toEqual([0, 1, 2, 3, 4])
  expect(getWeeks().map((w) => isFreeWeek(w.order))).toEqual([
    true,
    true,
    false,
    false,
    false
  ])
  expect(isFreeWeek(0)).toBe(false)
  expect(getLesson('demo-lesson-2')?.week.order).toBe(3)
})

it('counts local calendar dates across DST and rejects malformed links', () => {
  const now = new Date(2026, 2, 31, 23)
  expect(nightAge('2026-03-31', now)).toBe('recent')
  expect(nightAge('2026-03-25', now)).toBe('recent')
  expect(nightAge('2026-03-24', now)).toBe('older')
  for (const date of [
    '2026-04-01',
    '2026-02-29',
    '2026',
    '2026-03-31T23:15',
    'bad'
  ]) {
    expect(nightAge(date, now)).toBe('invalid')
  }
})

it('keeps test credentials out of release and rejects wrong stores', () => {
  expect(acceptsKey('test_example', 'ios', true, true)).toBe(true)
  expect(acceptsKey('test_example', 'ios', false, true)).toBe(false)
  expect(acceptsKey('appl_example', 'ios', false, true)).toBe(true)
  expect(acceptsKey('goog_example', 'ios', false, true)).toBe(false)
  expect(acceptsKey('sk_example', 'ios', true, true)).toBe(false)
})

it('blocks App Store sales when a build falls back to placeholders', () => {
  expect(hasReleaseCourse).toBe(false)
  expect(acceptsKey('appl_example', 'ios', false, hasReleaseCourse)).toBe(false)
  expect(acceptsKey('appl_example', 'ios', true, hasReleaseCourse)).toBe(false)
  expect(acceptsKey('test_example', 'ios', true, hasReleaseCourse)).toBe(true)
})
