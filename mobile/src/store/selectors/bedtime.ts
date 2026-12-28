import { createSelector } from '@reduxjs/toolkit'
import { selectPro } from '@reducers/access'
import { RootState } from '@store/store'
import { BedtimeTarget, bedtimeForTonight, buildTarget } from '@helpers/bedtime'
import {
  buildShiftPlan,
  isPlanOver,
  planDayFor,
  planProgress
} from '@helpers/jetlag'
import { addDays, addMinutes, setHours, subDays, subMinutes } from 'date-fns'

/**
 * Tonight's bedtime target: the goal bedtime, unless an active jet lag plan
 * covers tonight — then the shifted target wins. Not memoized: it depends
 * on the wall clock.
 */
export const selectBedtimeTarget = (
  state: RootState,
  now: Date = new Date()
): BedtimeTarget => {
  return targetFor(state.settings, state.trips, selectPro(state), now)
}

function targetFor(
  settings: RootState['settings'],
  trips: RootState['trips'],
  pro: boolean,
  now: Date
): BedtimeTarget {
  const { goalBedtimeMinutes, goalWakeMinutes, windDownMinutes } = settings
  const trip = pro ? trips.activeTrip : undefined

  if (trip) {
    const plan = buildShiftPlan(trip, goalBedtimeMinutes, goalWakeMinutes)
    const sleepDay = now.getHours() < 12 ? subDays(now, 1) : now
    if (!isPlanOver(plan, sleepDay)) {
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

// Only memoize render reads, where the clock is an explicit input.
export const selectDisplayedTarget = createSelector(
  [
    (state: RootState) => state.settings,
    (state: RootState) => state.trips,
    selectPro,
    (_state: RootState, now: Date) => now
  ],
  (settings, trips, pro, now) => {
    const current = targetFor(settings, trips, pro, now)
    if (now < addMinutes(current.bedtime, 90)) return current

    // Morning visitors need the coming evening, including its trip adjustment.
    const noon = setHours(now, 12)
    return targetFor(
      settings,
      trips,
      pro,
      now.getHours() < 12 ? noon : addDays(noon, 1)
    )
  }
)
