import { Night, Value } from '@typings/Sleepdata'
import { deriveHabitualWindow, formatMinutes } from '../habitual'

const night = (
  id: string,
  start: string,
  end: string,
  value: Value = Value.Asleep
): Night => ({
  id,
  sourceId: 'test',
  sourceName: 'test',
  value,
  startDate: start,
  endDate: end,
  totalDuration: 0
})

const NOW = new Date('2026-08-31T12:00:00.000Z')

describe('deriveHabitualWindow', () => {
  it('returns undefined with no data', () => {
    expect(deriveHabitualWindow([], 14, NOW)).toBeUndefined()
  })

  it('computes a median window across nights, handling midnight wrap', () => {
    const nights = [
      night('a', '2026-08-28T22:30:00', '2026-08-29T06:30:00'),
      night('b', '2026-08-29T23:00:00', '2026-08-30T07:00:00'),
      night('c', '2026-08-31T00:30:00', '2026-08-31T07:30:00')
    ]

    const window = deriveHabitualWindow(nights, 14, NOW)
    expect(window).toBeDefined()
    expect(window?.sampleCount).toBe(3)
    // median of 22:30, 23:00, 00:30 in noon-shifted space is 23:00
    expect(formatMinutes(window!.bedtimeMinutes)).toBe('23:00')
    expect(formatMinutes(window!.wakeMinutes)).toBe('07:00')
  })

  it('merges multiple samples of one night into a single window', () => {
    const nights = [
      night('a1', '2026-08-30T22:00:00', '2026-08-31T01:00:00'),
      night('a2', '2026-08-31T01:30:00', '2026-08-31T06:00:00')
    ]

    const window = deriveHabitualWindow(nights, 14, NOW)
    expect(window?.sampleCount).toBe(1)
    expect(formatMinutes(window!.bedtimeMinutes)).toBe('22:00')
    expect(formatMinutes(window!.wakeMinutes)).toBe('06:00')
  })

  it('ignores nights older than the lookback window', () => {
    const nights = [
      night('old', '2026-07-01T22:00:00', '2026-07-02T06:00:00'),
      night('new', '2026-08-30T23:00:00', '2026-08-31T07:00:00')
    ]

    const window = deriveHabitualWindow(nights, 14, NOW)
    expect(window?.sampleCount).toBe(1)
    expect(formatMinutes(window!.bedtimeMinutes)).toBe('23:00')
  })

  it('falls back to in-bed samples when no asleep samples exist', () => {
    const nights = [
      night('a', '2026-08-30T22:00:00', '2026-08-31T06:00:00', Value.InBed)
    ]

    const window = deriveHabitualWindow(nights, 14, NOW)
    expect(window?.sampleCount).toBe(1)
  })
})

describe('formatMinutes', () => {
  it('formats and wraps', () => {
    expect(formatMinutes(0)).toBe('00:00')
    expect(formatMinutes(22 * 60 + 30)).toBe('22:30')
    expect(formatMinutes(25 * 60)).toBe('01:00')
    expect(formatMinutes(-30)).toBe('23:30')
  })
})
