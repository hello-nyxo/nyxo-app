import { format, subDays } from 'date-fns'
import type { Routine } from '@reducers/routine'

/** After-midnight bedtimes belong to the evening on which the plan started. */
export const eveningOf = (bedtime: Date) =>
  bedtime.getHours() < 12 ? subDays(bedtime, 1) : bedtime

export function routineReview(
  completed: Record<string, Routine>,
  evening: Date,
  range: number
) {
  const days = Array.from({ length: range }, (_, i) => {
    const date = subDays(evening, range - i - 1)
    const key = format(date, 'yyyy-MM-dd')
    return { key, date, routine: completed[key] }
  })
  const total = days.filter((d) => d.routine).length
  const recent = days.slice(-7).filter((d) => d.routine).length
  const prior =
    range < 14 ? undefined : days.slice(-14, -7).filter((d) => d.routine).length
  return { days, total, recent, prior }
}
