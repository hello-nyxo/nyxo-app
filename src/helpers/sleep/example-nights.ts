import { addMinutes, format, set, subDays } from 'date-fns'
import type { SleepNight } from './consistency'

// In-memory visual fixture for the simulator. No HealthKit or storage calls.
export function exampleNights(now: Date): SleepNight[] {
  return Array.from({ length: 30 }, (_, index) => {
    const day = subDays(now, index + 1)
    const start = set(day, {
      hours: 22,
      minutes: 45,
      seconds: 0,
      milliseconds: 0
    })
    const onset = addMinutes(start, day.getDay() === 0 ? 48 : 0)
    const end = addMinutes(onset, 420)
    return {
      date: format(end, 'yyyy-MM-dd'),
      bedStart: onset.toISOString(),
      bedEnd: end.toISOString(),
      sleepStart: onset.toISOString(),
      sleepEnd: end.toISOString(),
      inBedMinutes: 420,
      asleepMinutes: 420
    }
  })
}
