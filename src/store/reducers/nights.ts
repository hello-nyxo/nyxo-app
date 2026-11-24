import { matchDayAndNight } from '@helpers/sleep/sleep-data-helper'
import { createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit'
import { RootState } from '@store/store'
import { Night, Value } from '@typings/Sleepdata'
import { getSelectedDate } from './calendar'

export type { Night }

type State = Array<Night>

const initialState: State = []

const nightsSlice = createSlice({
  name: 'nightsSlice',
  initialState,
  reducers: {
    addNights: (state, action: PayloadAction<Array<Night>>) => {
      const nights: Night[] = []
      state.forEach((night) => {
        if (nights.find((n) => n.id === night.id)) {
          return
        }
        nights.push(night)
      })

      action.payload.forEach((night) => {
        if (nights.find((n) => n.id === night.id)) {
          return
        }
        nights.push(night)
      })
      state.splice(0, state.length, ...nights)
    }
  }
})

export const { addNights } = nightsSlice.actions

export default nightsSlice.reducer

const getNights = (state: RootState) => state.nights

export const getNightForSelectedDate = createSelector(
  [getNights, getSelectedDate],
  (nights, selectedDate) => {
    return nights.filter((night) => {
      return matchDayAndNight(night.startDate, selectedDate)
    })
  }
)

export const getInBedDuration = createSelector(
  [getNightForSelectedDate],
  (nights: Night[]) =>
    nights
      .filter((night) => night.value === Value.InBed)
      .reduce(
        (accumulator, currentValue) => accumulator + currentValue.totalDuration,
        0
      )
)

export const getAsleepDuration = createSelector(
  [getNightForSelectedDate],
  (nights: Night[]) =>
    nights
      .filter((night) => night.value === Value.Asleep)
      .reduce(
        (accumulator, currentValue) => accumulator + currentValue.totalDuration,
        0
      )
)

export const getMonthOfNights = createSelector(getNights, (night) => night)
