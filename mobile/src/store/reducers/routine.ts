import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { isValid, parseISO } from 'date-fns'

export const routines = ['read', 'phone', 'lights', 'list'] as const
export type Routine = (typeof routines)[number]

type State = {
  choice: Routine
  // Local evening dates. A check-in is a completed habit, never a sleep sample.
  completed: Record<string, Routine>
}

const initialState: State = { choice: 'read', completed: {} }

const routine = createSlice({
  name: 'routine',
  initialState,
  reducers: {
    chooseRoutine(state, action: PayloadAction<Routine>) {
      state.choice = action.payload
    },
    toggleRoutine(state, action: PayloadAction<string>) {
      const key = action.payload
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isValid(parseISO(key))) return
      if (state.completed[key]) {
        delete state.completed[key]
      } else {
        // Records stay until the person removes them.
        state.completed[key] = state.choice
      }
    },
    clearRoutine: () => initialState
  }
})

export const { chooseRoutine, toggleRoutine, clearRoutine } = routine.actions
export default routine.reducer
