import type { Night } from '@typings/Sleepdata'
import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { RootState } from '@store/store'

type State = {
  selectedDay: string
  historical?: Night[]
}

const initialState: State = {
  selectedDay: new Date().toISOString()
}

const calendarSlice = createSlice({
  name: 'calendarSlice',
  initialState,
  reducers: {
    setSelectedDay: (state, action: PayloadAction<string>) => {
      state.selectedDay = action.payload
      state.historical = undefined
    },
    setHistoricalNight: (
      state,
      action: PayloadAction<{ date: string; nights: Night[] }>
    ) => {
      if (state.selectedDay === action.payload.date)
        state.historical = action.payload.nights
    }
  }
})

export const { setSelectedDay, setHistoricalNight } = calendarSlice.actions

export default calendarSlice.reducer

export const getSelectedDate = (state: RootState) => state.calendar.selectedDay
