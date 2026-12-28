import { differenceInCalendarDays, isValid, parseISO } from 'date-fns'

// The CMS stores the introduction first, then the four coaching weeks.
export const weekNumber = (order: number) => order - 1
export const isFreeWeek = (order: number) => order === 1 || order === 2
/** Nights this recent are already in memory. Older ones are read on request. */
export const RECENT_DAYS = 7

export function nightAge(date: string, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'invalid'
  const day = parseISO(date)
  const age = differenceInCalendarDays(now, day)
  if (!isValid(day) || age < 0) return 'invalid'
  return age < RECENT_DAYS ? 'recent' : 'older'
}

export function acceptsKey(
  key: string,
  platform: string,
  development: boolean,
  hasReleaseCourse: boolean
) {
  if (development && key.startsWith('test_')) return true
  return (
    hasReleaseCourse &&
    ((platform === 'ios' && key.startsWith('appl_')) ||
      (platform === 'android' && key.startsWith('goog_')))
  )
}
