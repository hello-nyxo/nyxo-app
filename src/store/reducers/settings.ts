import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export type BedtimeSettings = {
  /** Minutes from midnight, may exceed 24h space via wrap (e.g. 22:30 = 1350) */
  goalBedtimeMinutes: number
  /** Minutes from midnight (e.g. 07:00 = 420) */
  goalWakeMinutes: number
  /** How long before bedtime the wind-down phase starts */
  windDownMinutes: number
}

type State = BedtimeSettings & {
  healthKitEnabled: boolean
  recapRequested?: boolean
  notificationsEnabled: boolean
  onboardingCompleted: boolean
  /** Rounded to about 10 km. Valid only in the time zone it was read in. */
  place?: { lat: number; lon: number; zone: string }
  /** Honored only in dev/simulator builds — see usePro */
  devProUnlocked: boolean
}

const initialState: State = {
  goalBedtimeMinutes: 22 * 60 + 30,
  goalWakeMinutes: 7 * 60,
  windDownMinutes: 60,
  healthKitEnabled: false,
  notificationsEnabled: false,
  onboardingCompleted: false,
  devProUnlocked: false
}

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setGoalBedtime: (state, action: PayloadAction<number>) => {
      state.goalBedtimeMinutes = action.payload
    },
    setGoalWake: (state, action: PayloadAction<number>) => {
      state.goalWakeMinutes = action.payload
    },
    setWindDownMinutes: (state, action: PayloadAction<number>) => {
      state.windDownMinutes = action.payload
    },
    setHealthKitEnabled: (state, action: PayloadAction<boolean>) => {
      state.healthKitEnabled = action.payload
      state.recapRequested = action.payload
    },
    setNotificationsEnabled: (state, action: PayloadAction<boolean>) => {
      state.notificationsEnabled = action.payload
    },
    setPlace: (state, action: PayloadAction<State['place']>) => {
      state.place = action.payload
    },
    completeOnboarding: (state) => {
      state.onboardingCompleted = true
    },
    setDevProUnlocked: (state, action: PayloadAction<boolean>) => {
      state.devProUnlocked = action.payload
    }
  }
})

export const {
  setGoalBedtime,
  setGoalWake,
  setWindDownMinutes,
  setHealthKitEnabled,
  setNotificationsEnabled,
  setPlace,
  completeOnboarding,
  setDevProUnlocked
} = settingsSlice.actions

export default settingsSlice.reducer
