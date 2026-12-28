import { received } from './health'
import { format } from 'date-fns'
import { nightKey } from '@helpers/sleep/consistency'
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
  extraReducers: (builder) => {
    builder.addCase(received, (_, action) => action.payload.nights)
  },
  reducers: {
    replaceNights: (_state, action: PayloadAction<Night[]>) =>
      Array.from(new Map(action.payload.map((n) => [n.id, n])).values())
  }
})

export const { replaceNights } = nightsSlice.actions

export default nightsSlice.reducer

const getNights = (state: RootState) => state.nights

export const getNightForSelectedDate = createSelector(
  [getNights, getSelectedDate, (state: RootState) => state.calendar.historical],
  (nights, selectedDate, historical) => {
    const date = format(new Date(selectedDate), 'yyyy-MM-dd')
    return (historical ?? nights).filter((night) => {
      return (night.morningDate ?? nightKey(new Date(night.endDate))) === date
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

export const getMonthOfNights = getNights
