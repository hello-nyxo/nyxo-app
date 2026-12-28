import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { Trip } from '@helpers/jetlag'

type State = {
  activeTrip?: Trip
}

const initialState: State = {}

const tripsSlice = createSlice({
  name: 'trips',
  initialState,
  reducers: {
    startTrip: (state, action: PayloadAction<Trip>) => {
      state.activeTrip = action.payload
    },
    endTrip: (state) => {
      state.activeTrip = undefined
    }
  }
})

export const { startTrip, endTrip } = tripsSlice.actions

export default tripsSlice.reducer
