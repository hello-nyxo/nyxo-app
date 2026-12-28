import { compareHabits } from '../evening'
import { addDays, format } from 'date-fns'
import { buildTarget } from '../bedtime'
import {
  wakeFor,
  minutesLeft,
  experimentCount,
  experimentDay,
  reviewWeek,
  playbook,
  sleepPattern,
  suggestion,
  targetKey
} from '../evening'
import { exampleNights } from '../sleep/example-nights'
import evenings, { setExperiment, markBedtime } from '@reducers/evenings'
import { clearRoutine } from '@reducers/routine'

const now = new Date(2026, 11, 21, 20, 30)
const normal = buildTarget(1380, 20, now)
const wake = wakeFor(normal.bedtime, 420)
const time = (d: Date) => format(d, 'yyyy-MM-dd HH:mm')

test('a 7am wake and 11pm bedtime leave 130 minutes before wind-down', () => {
  expect(minutesLeft(normal.windDownStart, now)).toBe(130)
  expect(time(wake)).toBe('2026-12-22 07:00')
})
test('a bedtime past midnight still belongs to its evening', () => {
  const late = buildTarget(30, 20, now)
  expect(time(late.bedtime)).toBe('2026-12-22 00:30')
  expect(targetKey(late)).toBe('2026-12-21')
})
test('after-midnight and daytime wake targets stay on the correct date', () => {
  expect(time(wakeFor(new Date(2026, 11, 22, 0, 45), 420))).toBe(
    '2026-12-22 07:00'
  )
  expect(time(wakeFor(new Date(2026, 11, 22, 23, 45), 5))).toBe(
    '2026-12-23 00:05'
  )
})
test('goal snapshots, no invented nights and seven matching calendar days', () => {
  const checks = {
    '2026-12-20': { at: 100, goal: 100 },
    '2026-12-19': { at: 3600100, goal: 100 },
    '2026-12-14': { at: 100, goal: 100 }
  }
  const completed = {
    '2026-12-20': 'read',
    '2026-12-19': 'list',
    '2026-12-13': 'read'
  } as const
  const week = reviewWeek(now, completed, checks)
  expect(week).toMatchObject({ logged: 2, onTime: 1, delay: 30, marked: 2 })
  expect(reviewWeek(now, completed, checks, 7)).toMatchObject({
    logged: 1,
    onTime: 1,
    delay: 0,
    marked: 1
  })
  expect(reviewWeek(now, {}, {}).delay).toBeUndefined()
  expect(playbook(now, completed, checks)[0]).toMatchObject({
    habit: 'read',
    tries: 2,
    logged: 1,
    onTime: 1
  })
})
test('the first seven evenings include only the selected experiment habit', () => {
  const test = { start: '2026-12-15', habit: 'list' } as const
  const done = {
    '2026-12-15': 'list',
    '2026-12-14': 'list',
    '2026-12-17': 'read',
    '2026-12-21': 'list',
    '2026-12-22': 'list'
  } as const
  expect(experimentDay(test, now)).toBe(7)
  expect(experimentDay(test, addDays(now, 1))).toBe(0)
  expect(experimentCount(test, done, now)).toBe(2)
})
test('deleting check-ins also clears the experiment, and bedtime records', () => {
  let state = evenings(
    undefined,
    markBedtime({ key: '2026-12-20', check: { at: 0, goal: 0 } })
  )
  state = evenings(
    state,
    setExperiment({ start: '2026-12-20', habit: 'phone' })
  )
  expect(evenings(state, clearRoutine())).toEqual({ checks: {} })
})
test('identifies a repeated late evening and recommends the matching action', () => {
  const data = exampleNights(now)
  const pattern = sleepPattern(data, now)
  expect(pattern?.latest?.day.getDay()).toBe(0)
  expect(pattern?.latest?.delay).toBe(48)
  expect(suggestion(pattern, reviewWeek(now, {}, {}))).toBe('list')
  expect(suggestion(undefined, reviewWeek(now, {}, {}))).toBe('read')
  expect(
    suggestion(pattern, { ...reviewWeek(now, {}, {}), logged: 3, delay: 20 })
  ).toBe('phone')
})
test('avoids a weekday comparison for sparse, missing, short or future sleep samples', () => {
  const data = exampleNights(now)
  expect(sleepPattern(data.slice(0, 4), now)).toBeUndefined()
  expect(
    sleepPattern(
      data.map((n) => ({ ...n, sleepStart: undefined })),
      now
    )
  ).toBeUndefined()
  expect(
    sleepPattern(
      data.map((n) => ({ ...n, asleepMinutes: 90 })),
      now
    )
  ).toBeUndefined()
  expect(sleepPattern(data, addDays(now, -35))).toBeUndefined()
  expect(sleepPattern(data.slice(0, 9), now)?.latest).toBeUndefined()
})

test('a lights-out tap during the goal minute counts consistently in both reports', () => {
  const checks = { '2026-12-20': { at: 59999, goal: 0 } }
  const habits = { '2026-12-20': 'read' } as const
  expect(playbook(now, habits, checks)[0].onTime).toBe(1)
  expect(reviewWeek(now, habits, checks).onTime).toBe(1)
})

test('playbook compares paired check-ins only, ignoring sparse habits and ties', () => {
  const read = { habit: 'read', tries: 10, onTime: 4, logged: 5 } as const
  const list = { habit: 'list', tries: 12, onTime: 3, logged: 6 } as const
  const phone = { habit: 'phone', tries: 2, onTime: 2, logged: 2 } as const
  expect(compareHabits([list, read, phone])).toEqual({
    first: read,
    otherOnTime: 3,
    otherLogged: 6
  })
  expect(compareHabits([phone, read])).toBeUndefined()
  expect(
    compareHabits([read, { ...list, logged: 5, onTime: 4 }])
  ).toBeUndefined()
})
