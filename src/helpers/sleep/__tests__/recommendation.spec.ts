import { Night, Value } from '@typings/Sleepdata'
import { addDays, set, subDays } from 'date-fns'
import { groupIntoSleepNights } from '../consistency'
import { formatMinutes } from '../habitual'
import {
  analyzeSchedule,
  regularityTier,
  roundToQuarterHour
} from '../recommendation'

const asleep = (id: string, start: string, end: string): Night => ({
  id,
  sourceId: 't',
  sourceName: 't',
  value: Value.Asleep,
  startDate: start,
  endDate: end,
  totalDuration: 0
})

const NOW = new Date('2026-09-02T12:00:00')

/** n nights ending on the mornings before NOW, same clock times each night */
const nights = (n: number, bed: string, wake: string, jitter = 0) =>
  groupIntoSleepNights(
    Array.from({ length: n }, (_, i) => {
      const [bh, bm] = bed.split(':').map(Number)
      const [wh, wm] = wake.split(':').map(Number)
      const evening = subDays(new Date('2026-09-01T12:00:00'), i)
      const startDay = bh < 12 ? addDays(evening, 1) : evening
      const start = set(startDay, {
        hours: bh,
        minutes: bm + (i % 2 === 0 ? jitter : -jitter),
        seconds: 0,
        milliseconds: 0
      })
      const end = set(addDays(evening, 1), {
        hours: wh,
        minutes: wm,
        seconds: 0,
        milliseconds: 0
      })
      return asleep(String(i), start.toISOString(), end.toISOString())
    })
  )

describe('roundToQuarterHour', () => {
  it('rounds and wraps', () => {
    expect(roundToQuarterHour(22 * 60 + 52)).toBe(22 * 60 + 45)
    expect(roundToQuarterHour(23 * 60 + 53)).toBe(0)
  })
})

describe('regularityTier', () => {
  it('buckets deviation', () => {
    expect(regularityTier(12)).toBe('regular')
    expect(regularityTier(45)).toBe('fair')
    expect(regularityTier(80)).toBe('irregular')
  })
})

describe('analyzeSchedule', () => {
  it('needs at least five nights', () => {
    expect(analyzeSchedule(nights(4, '22:50', '06:50'), NOW)).toBeUndefined()
  })

  it('skips naps and in-bed entries without recorded sleep', () => {
    const records = nights(6, '22:52', '06:50')
    records[0].asleepMinutes = 45
    records[1].sleepStart = undefined
    expect(analyzeSchedule(records, NOW)).toBeUndefined()
  })

  it('does not count sleep records that end in the future', () => {
    const records = nights(6, '22:52', '06:50')
    records[0].sleepEnd = addDays(NOW, 1).toISOString()
    expect(analyzeSchedule(records, NOW)?.nightsTracked).toBe(5)
  })

  it('rounds a stable recorded schedule', () => {
    const analysis = analyzeSchedule(nights(6, '22:52', '06:50', 20), NOW)
    expect(analysis?.reason).toBe('keep')
    expect(formatMinutes(analysis!.recommendedBedtimeMinutes)).toBe('22:45')
    expect(formatMinutes(analysis!.recommendedWakeMinutes)).toBe('06:45')
    expect(analysis?.tier).toBe('regular')
  })

  it('moves bedtime earlier for a short sleeper', () => {
    const analysis = analyzeSchedule(nights(6, '00:40', '06:50'), NOW)
    expect(analysis?.reason).toBe('extend')
    expect(formatMinutes(analysis!.recommendedWakeMinutes)).toBe('06:45')
    expect(formatMinutes(analysis!.recommendedBedtimeMinutes)).toBe('23:15')
  })
})
