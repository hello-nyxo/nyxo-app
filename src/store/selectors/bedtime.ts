import { RootState } from '@store/store'
import { BedtimeTarget, bedtimeForTonight, buildTarget } from '@helpers/bedtime'
import {
  buildShiftPlan,
  isPlanOver,
  planDayFor,
  planProgress
} from '@helpers/jetlag'
import { subMinutes } from 'date-fns'

/**
 * Tonight's bedtime target: the goal bedtime, unless an active jet lag plan
 * covers tonight — then the shifted target wins. Not memoized: it depends
 * on the wall clock.
 */
export const selectBedtimeTarget = (
  state: RootState,
  now: Date = new Date()
): BedtimeTarget => {
  const { goalBedtimeMinutes, goalWakeMinutes, windDownMinutes } =
    state.settings
  const trip = state.trips.activeTrip

  if (trip) {
    const plan = buildShiftPlan(trip, goalBedtimeMinutes, goalWakeMinutes)
    if (!isPlanOver(plan, now)) {
      // The sleep day runs noon→noon, so before noon tonight's plan day is
      // yesterday's date.
      const sleepDay =
        now.getHours() < 12
          ? new Date(now.valueOf() - 24 * 60 * 60 * 1000)
          : now
      const day = planDayFor(plan, sleepDay)
      if (day) {
        const bedtime = bedtimeForTonight(day.bedtimeMinutes, now)
        const progress = planProgress(plan, sleepDay)
        return {
          bedtime,
          windDownStart: subMinutes(bedtime, windDownMinutes),
          source: 'jetlag',
          trip: progress
            ? {
                destination: trip.destination,
                day: progress.day,
                totalDays: progress.totalDays
              }
            : undefined
        }
      }
    }
  }

  return buildTarget(goalBedtimeMinutes, windDownMinutes, now)
}

/** Target for an arbitrary night (used to schedule upcoming notifications). */
export const selectBedtimeTargetForNight = (
  state: RootState,
  night: Date
): BedtimeTarget => selectBedtimeTarget(state, night)
