import { exampleNights } from '@helpers/sleep/example-nights'
import { useMemo } from 'react'
import { subDays } from 'date-fns'
import { useAppSelector } from '@hooks/redux'
import { groupIntoSleepNights } from '@helpers/sleep/consistency'
import {
  reviewWeek,
  sleepPattern,
  suggestion,
  dayKey,
  experimentDay
} from '@helpers/evening'

export function useReview(evening: Date, now: Date, preview = false) {
  const { checks, experiment } = useAppSelector((s) => s.evenings)
  const { choice, completed } = useAppSelector((s) => s.routine)
  const nights = useAppSelector((s) => s.nights)
  const records = useMemo(() => groupIntoSleepNights(nights), [nights])
  const pattern = useMemo(
    () => sleepPattern(preview ? exampleNights(now) : records, now),
    [records, now, preview]
  )
  const today = dayKey(evening)
  // Compare consecutive complete weeks until the user checks in this evening.
  const anchor =
    checks[today] || completed[today] ? evening : subDays(evening, 1)
  const week = reviewWeek(anchor, completed, checks)
  const previous = reviewWeek(anchor, completed, checks, 7)
  const idea = suggestion(pattern, week)
  const habit = idea === 'keep' ? choice : idea
  const day = experimentDay(experiment, evening)
  return {
    week,
    previous,
    pattern,
    habit,
    idea,
    anchor,
    checks,
    completed,
    experiment,
    day,
    today
  }
}
