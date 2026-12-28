import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { CheckIn, Experiment } from '@helpers/evening'
import { clearRoutine } from './routine'

type State = {
  checks: Record<string, CheckIn>
  experiment?: Experiment
}
const initialState: State = { checks: {} }
const evenings = createSlice({
  name: 'evenings',
  initialState,
  reducers: {
    setExperiment(state, action: PayloadAction<Experiment | undefined>) {
      state.experiment = action.payload
    },
    markBedtime(
      state,
      action: PayloadAction<{ key: string; check?: CheckIn }>
    ) {
      const { key, check } = action.payload
      if (!check) {
        delete state.checks[key]
        return
      }
      state.checks[key] = check
    }
  },
  extraReducers: (builder) => {
    builder.addCase(clearRoutine, () => initialState)
  }
})
export const { setExperiment, markBedtime } = evenings.actions
export default evenings.reducer
