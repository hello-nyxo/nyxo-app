import { format, subDays } from 'date-fns'
import { isRecordedSleepNight, type SleepNight } from './sleep/consistency'

// The date is the morning key assigned by groupIntoSleepNights. Keep wall
// times separate from elapsed minutes (awakenings and DST change the latter).
export function coachReport(records: SleepNight[], days: 7 | 28, now: Date) {
  const end = format(now, 'yyyy-MM-dd')
  const start = format(subDays(now, days - 1), 'yyyy-MM-dd')
  const rows = records.flatMap((n) => {
    if (n.date < start || n.date > end || !isRecordedSleepNight(n, now))
      return []
    return [
      [
        n.date,
        format(new Date(n.sleepStart), 'HH:mm'),
        format(new Date(n.sleepEnd), 'HH:mm'),
        Math.round(n.asleepMinutes)
      ] as const
    ]
  })
  const message = [
    'Nyxo/1,' + end + ',' + days,
    ...rows.map((row) => row.join(','))
  ].join('\n')
  return { start, end, rows, message }
}
