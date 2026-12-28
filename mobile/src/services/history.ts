import { addDays, format, startOfDay } from 'date-fns'
import type { Night } from '@typings/Sleepdata'
import type { Recap } from '@helpers/sleep/recap'
import type { History } from '@helpers/dataExport'
import { firstSleep, readHealth } from './healthkit'

const span = 42

/**
 * The whole Apple Health sleep history, read in six-week windows so years of
 * heart rate never sit in one query. Windows overlap by a day on each side and
 * keep only their own mornings, so no night is cut in half or counted twice.
 */
export async function readHistory(
  now: Date,
  progress: (share: number) => void,
  cancelled: () => boolean
): Promise<History | undefined> {
  const first = await firstSleep()
  const nights: Recap[] = []
  const records = new Map<string, Night>()
  let partial = false
  if (!first) return { nights, records: [], partial }
  const begin = startOfDay(first)
  const key = (date: Date) => format(date, 'yyyy-MM-dd')
  for (let from = begin; from <= now; from = addDays(from, span)) {
    if (cancelled()) return undefined
    progress(Math.min(1, (+from - +begin) / Math.max(1, +now - +begin)))
    const next = addDays(from, span)
    const chunk = await readHealth(
      addDays(from, -1),
      new Date(Math.min(+addDays(next, 1), +now)),
      true
    )
    partial ||= chunk.partial
    nights.push(
      ...chunk.recaps.filter((n) => n.date >= key(from) && n.date < key(next))
    )
    for (const row of chunk.nights) {
      const start = new Date(row.startDate)
      if (start >= from && start < next) records.set(row.id, row)
    }
  }
  if (cancelled()) return undefined
  return { nights, records: [...records.values()], partial }
}
