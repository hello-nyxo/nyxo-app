import { addMinutes, format, set, subDays } from 'date-fns'
import type { SleepStage } from '@typings/Sleepdata'
import type { Recap } from './recap'

// Simulator-only visual fixture. Never put synthetic records in the Health store.
export function exampleRecaps(now: Date): Recap[] {
  const morning = now.getHours() < 7 ? subDays(now, 1) : now
  return Array.from({ length: 28 }, (_, index) => {
    const day = subDays(morning, 27 - index)
    const exercise = [12, 38, 47, 18, 26, 9, 54][index % 7]
    const end = +addMinutes(
      set(day, { hours: 6, minutes: 41, seconds: 0, milliseconds: 0 }),
      -index % 9
    )
    const extra = exercise >= 30 ? 28 : 0
    const lengths = [
      16,
      43,
      32,
      14,
      4,
      32,
      24,
      17,
      10,
      27,
      6,
      40,
      32,
      13,
      35,
      3,
      33,
      27 + extra,
      26 + (index % 17)
    ]
    const stages: SleepStage[] = [
      'core',
      'deep',
      'core',
      'rem',
      'awake',
      'core',
      'deep',
      'core',
      'rem',
      'core',
      'awake',
      'core',
      'rem',
      'deep',
      'core',
      'awake',
      'rem',
      'core',
      'rem'
    ]
    const total = lengths.reduce((a, b) => a + b)
    const start = end - total * 60000
    let t = start
    const segments = lengths.map((length, i) => ({
      start: t,
      end: (t += length * 60000),
      stage: stages[i]
    }))
    const pulse = Array.from({ length: Math.floor(total / 5) }, (_, i) => ({
      time: start + i * 300000,
      value: Math.round(
        54 +
          (index % 3) +
          Math.cos(i / 15) * 5 +
          3 * Math.sin(i / 4) +
          Math.sin(i * 7) * 2 +
          (i === 21 || i === 43 ? 9 : 0)
      )
    }))
    return {
      date: format(day, 'yyyy-MM-dd'),
      start,
      end,
      minutes: total - 13,
      segments,
      pulse,
      exercise,
      heart: pulse.reduce((sum, p) => sum + p.value, 0) / pulse.length,
      hrv: 43 + (index % 6) * 3,
      temperature: 35.8 + (index % 8) / 10 + (index === 27 ? 0.3 : 0),
      breathing: 14 + (index % 6) / 5
    }
  })
}
