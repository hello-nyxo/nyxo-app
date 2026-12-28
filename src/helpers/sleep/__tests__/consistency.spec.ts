import { Night, Value } from '@typings/Sleepdata'
import {
  nightAxis,
  computeConsistencyStats,
  groupIntoSleepNights,
  nightsInRange
} from '../consistency'
import { formatMinutes } from '../habitual'

const sample = (
  id: string,
  start: string,
  end: string,
  value: Value,
  minutes: number
): Night => ({
  id,
  sourceId: 't',
  sourceName: 't',
  value,
  startDate: start,
  endDate: end,
  totalDuration: minutes
})

const NOW = new Date('2026-09-02T12:00:00')

describe('groupIntoSleepNights', () => {
  it('keeps a midnight-straddling night in one piece', () => {
    const nights = groupIntoSleepNights([
      sample(
        'b',
        '2026-09-01T22:30:00',
        '2026-09-02T06:30:00',
        Value.InBed,
        480
      ),
      sample(
        'a1',
        '2026-09-01T22:45:00',
        '2026-09-01T23:59:00',
        Value.Asleep,
        74
      ),
      sample(
        'a2',
        '2026-09-02T00:00:00',
        '2026-09-02T06:15:00',
        Value.Asleep,
        375
      )
    ])

    expect(nights).toHaveLength(1)
    expect(nights[0].date).toBe('2026-09-02')
    expect(nights[0].inBedMinutes).toBe(480)
    expect(nights[0].asleepMinutes).toBe(449)
  })

  it('counts overlapping samples once (two sources logging the same span)', () => {
    const nights = groupIntoSleepNights([
      sample(
        'phone',
        '2026-09-01T23:00:00',
        '2026-09-02T07:00:00',
        Value.Asleep,
        480
      ),
      sample(
        'watch',
        '2026-09-01T23:30:00',
        '2026-09-02T06:30:00',
        Value.Asleep,
        420
      )
    ])
    expect(nights).toHaveLength(1)
    expect(nights[0].asleepMinutes).toBe(480)
  })

  it('separates distinct nights and sorts by date', () => {
    const nights = groupIntoSleepNights([
      sample(
        'n2',
        '2026-09-01T23:00:00',
        '2026-09-02T07:00:00',
        Value.Asleep,
        480
      ),
      sample(
        'n1',
        '2026-08-31T23:00:00',
        '2026-09-01T07:00:00',
        Value.Asleep,
        480
      )
    ])
    expect(nights.map((night) => night.date)).toEqual([
      '2026-09-01',
      '2026-09-02'
    ])
  })
})

describe('computeConsistencyStats', () => {
  const nights = groupIntoSleepNights([
    sample(
      '1',
      '2026-08-30T22:00:00',
      '2026-08-31T06:00:00',
      Value.Asleep,
      480
    ),
    sample(
      '2',
      '2026-08-31T23:00:00',
      '2026-09-01T07:00:00',
      Value.Asleep,
      480
    ),
    sample('3', '2026-09-01T22:30:00', '2026-09-02T06:30:00', Value.Asleep, 480)
  ])

  it('averages duration and clock times across midnight correctly', () => {
    const stats = computeConsistencyStats(nights, 7, NOW)
    expect(stats?.nightsTracked).toBe(3)
    expect(stats?.avgDurationMinutes).toBe(480)
    expect(formatMinutes(stats!.avgBedtimeMinutes)).toBe('22:30')
    expect(formatMinutes(stats!.avgWakeMinutes)).toBe('06:30')
  })

  it('reports bedtime regularity as a deviation in minutes', () => {
    const stats = computeConsistencyStats(nights, 7, NOW)
    expect(stats?.bedtimeRegularityMinutes).toBe(30)
  })

  it('returns undefined with no nights in range', () => {
    expect(computeConsistencyStats(nights, 7, new Date('2026-10-01'))).toBe(
      undefined
    )
  })

  it('range filtering excludes older nights', () => {
    expect(nightsInRange(nights, 2, NOW)).toHaveLength(2)
  })
})

it('does not silently count time in bed as measured sleep', () => {
  const rows = groupIntoSleepNights([
    sample(
      'bed',
      '2026-08-31T22:00:00',
      '2026-09-01T07:00:00',
      Value.InBed,
      540
    ),
    sample(
      'sleep',
      '2026-09-01T23:00:00',
      '2026-09-02T06:00:00',
      Value.Asleep,
      420
    )
  ])
  expect(computeConsistencyStats(rows, 7, NOW)).toMatchObject({
    nightsTracked: 1,
    avgDurationMinutes: 420
  })
})

test('the trend continues through noon on a late morning', () => {
  const morning = '2026-09-02'
  expect(
    nightAxis('2026-09-02T14:00:00', morning) -
      nightAxis('2026-09-02T06:00:00', morning)
  ).toBe(480)
})
