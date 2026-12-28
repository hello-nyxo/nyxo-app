import { Night, Value } from '@typings/Sleepdata'
import { groupIntoSleepNights } from '../consistency'
import {
  computeStreak,
  goalDurationMinutes,
  isNightOnGoal,
  summarizeRecentDays
} from '../streak'

const asleep = (id: string, start: string, end: string): Night => ({
  id,
  sourceId: 't',
  sourceName: 't',
  value: Value.Asleep,
  startDate: start,
  endDate: end,
  totalDuration: 0
})

const GOAL_BED = 22 * 60 + 30
const GOAL_WAKE = 6 * 60 + 30
const NOW = new Date('2026-09-02T12:00:00')

describe('isNightOnGoal', () => {
  it('accepts bedtimes within the tolerance either side of the goal', () => {
    const [early, late, off] = groupIntoSleepNights([
      asleep('e', '2026-08-30T22:05:00', '2026-08-31T06:00:00'),
      asleep('l', '2026-08-31T22:55:00', '2026-09-01T06:00:00'),
      asleep('o', '2026-09-01T23:15:00', '2026-09-02T06:00:00')
    ])
    expect(isNightOnGoal(early, GOAL_BED)).toBe(true)
    expect(isNightOnGoal(late, GOAL_BED)).toBe(true)
    expect(isNightOnGoal(off, GOAL_BED)).toBe(false)
  })

  it('handles goals past midnight without wrapping errors', () => {
    const [night] = groupIntoSleepNights([
      asleep('m', '2026-09-01T23:50:00', '2026-09-02T07:30:00')
    ])
    expect(isNightOnGoal(night, 10)).toBe(true) // goal 00:10
  })
})

describe('goalDurationMinutes', () => {
  it('measures across midnight', () => {
    expect(goalDurationMinutes(GOAL_BED, GOAL_WAKE)).toBe(480)
  })
})

describe('computeStreak', () => {
  it('counts consecutive on-goal nights back from today', () => {
    const nights = groupIntoSleepNights([
      asleep('1', '2026-08-30T22:20:00', '2026-08-31T06:00:00'),
      asleep('2', '2026-08-31T22:40:00', '2026-09-01T06:00:00'),
      asleep('3', '2026-09-01T22:30:00', '2026-09-02T06:00:00')
    ])
    expect(computeStreak(nights, GOAL_BED, NOW)).toBe(3)
  })

  it('skips an unsynced today but breaks on a missing earlier night', () => {
    const nights = groupIntoSleepNights([
      asleep('1', '2026-08-29T22:20:00', '2026-08-30T06:00:00'),
      asleep('3', '2026-08-31T22:30:00', '2026-09-01T06:00:00')
    ])
    // today (09-02) missing → start at 09-01 (ok) → 08-31 missing → stop
    expect(computeStreak(nights, GOAL_BED, NOW)).toBe(1)
  })

  it('resets on an off-goal night', () => {
    const nights = groupIntoSleepNights([
      asleep('1', '2026-08-30T22:20:00', '2026-08-31T06:00:00'),
      asleep('2', '2026-08-31T23:45:00', '2026-09-01T06:00:00'),
      asleep('3', '2026-09-01T22:30:00', '2026-09-02T06:00:00')
    ])
    expect(computeStreak(nights, GOAL_BED, NOW)).toBe(1)
  })
})

describe('summarizeRecentDays', () => {
  it('returns one chronological entry per day with ring progress', () => {
    const nights = groupIntoSleepNights([
      asleep('1', '2026-09-01T22:30:00', '2026-09-02T02:30:00') // 4h of 8h
    ])
    const days = summarizeRecentDays(nights, GOAL_BED, GOAL_WAKE, 7, NOW)
    expect(days).toHaveLength(7)
    expect(days[0].date).toBe('2026-08-27')
    expect(days[6]).toMatchObject({
      date: '2026-09-02',
      hasData: true,
      progress: 0.5,
      onGoal: true,
      isToday: true
    })
    expect(days[5].hasData).toBe(false)
  })
})
