import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { Recap } from '@helpers/sleep/recap'
import type { HealthSnapshot } from '../../services/healthkit'

type HealthState = {
  example?: boolean
  recaps: Recap[]
  status: 'idle' | 'reading' | 'failed' | 'partial' | 'ready'
  updated?: number
}
const initialState: HealthState = { recaps: [], status: 'idle' }
const health = createSlice({
  name: 'health',
  initialState,
  reducers: {
    setExample(state, action: PayloadAction<boolean>) {
      state.example = action.payload
    },
    reading(state) {
      state.status = 'reading'
    },
    failed(state) {
      state.status = 'failed'
    },
    received(
      _state,
      action: PayloadAction<HealthSnapshot & { updated: number }>
    ) {
      const { recaps, updated, partial } = action.payload
      return {
        recaps,
        updated,
        status: partial ? ('partial' as const) : ('ready' as const)
      }
    }
  }
})
export const { setExample, reading, failed, received } = health.actions
export default health.reducer
