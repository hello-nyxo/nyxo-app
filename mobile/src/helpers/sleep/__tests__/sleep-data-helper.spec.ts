import { Value } from '@typings/Sleepdata'
import { calculateEfficiency, calculateTotalSleep } from '../sleep-data-helper'
import { subWeeks } from 'date-fns'
import { matchDayAndNight } from '../sleep-data-helper'

// The chart labels a night by the local morning, independent of the test time zone.
const night = new Date(2020, 11, 12, 7).toISOString()
const day = new Date(2020, 11, 12).toISOString()
const wrongNight = subWeeks(new Date(day), 1).toISOString()

describe('sleep-data-helpers', () => {
  it(`matchDayAndNight returns night matching date`, () => {
    expect(matchDayAndNight(night, day)).toEqual(true)
  })
  it('groups the previous evening under its local wake date', () => {
    const evening = new Date(2020, 11, 11, 23).toISOString()
    expect(matchDayAndNight(evening, day)).toBe(true)
    expect(matchDayAndNight(evening, evening)).toBe(false)
  })
  it(`matchDayAndNight filters night not matching date`, () => {
    expect(matchDayAndNight(night, wrongNight)).toEqual(false)
  })
})

it('uses asleep time divided by time in bed and declines inconsistent data', () => {
  expect(calculateEfficiency(480, 420)).toBe('88 %')
  expect(calculateEfficiency(0, 60)).toBe('-')
  expect(calculateEfficiency(60, 90)).toBe('-')
})

it('counts overlapping sleep from different devices only once', () => {
  const sample = {
    id: '1',
    sourceName: 'Sample',
    sourceId: 'demo',
    totalDuration: 60,
    value: Value.Asleep,
    startDate: '2026-03-20T01:00Z',
    endDate: '2026-03-20T02:00Z'
  }
  expect(
    calculateTotalSleep([sample, { ...sample, id: '2' }], Value.Asleep)
  ).toBe(60)
})

it('assigns the local noon boundary to exactly one night', () => {
  const noon = new Date(2026, 2, 29, 12).toISOString()
  expect(matchDayAndNight(noon, noon)).toBe(false)
  expect(matchDayAndNight(noon, new Date(2026, 2, 30, 0).toISOString())).toBe(
    true
  )
})
