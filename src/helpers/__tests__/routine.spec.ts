import { format, parseISO } from 'date-fns'
import reducer, {
  chooseRoutine,
  toggleRoutine,
  clearRoutine
} from '@reducers/routine'
import { eveningOf, routineReview } from '../routine'
import { selectDisplayedTarget } from '@selectors/bedtime'
import type { RootState } from '@store/store'
import { minutesToHoursString } from '../time'

const plan = (minutes: number, when: string) => {
  const state = {
    settings: {
      goalBedtimeMinutes: minutes,
      goalWakeMinutes: 420,
      windDownMinutes: 60
    },
    trips: {},
    access: { subscribed: false, loading: false }
  } as RootState
  return selectDisplayedTarget(state, parseISO(when))
}

test('morning shows the next bedtime, while a recent missed target stays visible', () => {
  const early = plan(22 * 60 + 30, '2026-03-29T08:00:00')
  expect(format(early.bedtime, 'yyyy-MM-dd HH:mm')).toBe('2026-03-29 22:30')
  const late = plan(23 * 60 + 30, '2026-03-29T00:15:00')
  expect(format(late.bedtime, 'yyyy-MM-dd HH:mm')).toBe('2026-03-28 23:30')
})

test('after-midnight plan belongs to one evening on both sides of midnight', () => {
  for (const time of ['2026-12-31T23:40:00', '2027-01-01T00:05:00']) {
    const target = plan(30, time)
    expect(format(target.bedtime, 'yyyy-MM-dd HH:mm')).toBe('2027-01-01 00:30')
    expect(format(eveningOf(target.bedtime), 'yyyy-MM-dd')).toBe('2026-12-31')
  }
})

test('a calendar day has one selection and historical entries keep their original habit', () => {
  let state = reducer(undefined, chooseRoutine('lights'))
  state = reducer(state, toggleRoutine('2026-12-21'))
  state = reducer(state, chooseRoutine('phone'))
  expect(state.completed).toEqual({ '2026-12-21': 'lights' })
  expect(reducer(state, toggleRoutine('2026-12-21')).completed).toEqual({})
  expect(reducer(state, toggleRoutine('2026-12-33'))).toEqual(state)
  expect(reducer(state, clearRoutine()).completed).toEqual({})
})

test('history only counts visible check-ins and never infers a sleep result', () => {
  const completed = {
    '2026-12-01': 'phone',
    '2026-12-11': 'lights',
    '2026-12-21': 'read'
  } as const
  const day = parseISO('2026-12-21')
  expect(routineReview(completed, day, 7)).toMatchObject({
    total: 1,
    recent: 1,
    prior: undefined
  })
  expect(routineReview(completed, day, 14)).toMatchObject({
    total: 2,
    recent: 1,
    prior: 1
  })
  expect(routineReview(completed, day, 30)).toMatchObject({
    total: 3,
    recent: 1,
    prior: 1
  })
  expect(routineReview(completed, day, 7).days[0].key).toBe('2026-12-15')
})

test('new entries keep every earlier check-in', () => {
  let state = reducer(undefined, toggleRoutine('2026-11-21'))
  state = reducer(state, toggleRoutine('2026-11-22'))
  state = reducer(state, toggleRoutine('2026-12-21'))
  expect(Object.keys(state.completed)).toEqual([
    '2026-11-21',
    '2026-11-22',
    '2026-12-21'
  ])
})

test('time in bed is a duration independent of the twelve-hour clock', () => {
  expect(minutesToHoursString(810)).toBe('13 h 30 min')
  expect(minutesToHoursString(510)).toBe('8 h 30 min')
})
