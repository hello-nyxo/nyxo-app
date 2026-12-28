import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { RootState } from '@store/store'
import { isTestBuild } from '@helpers/environment'

// Never persist subscription decisions. RevenueCat supplies its own offline cache.
const access = createSlice({
  name: 'access',
  initialState: { loading: true, subscribed: false },
  reducers: {
    setSubscribed: (state, action: PayloadAction<boolean>) => {
      state.loading = false
      state.subscribed = action.payload
    }
  }
})

export const { setSubscribed } = access.actions
export const selectPro = (state: RootState) =>
  state.access.subscribed || (isTestBuild && state.settings.devProUnlocked)
export default access.reducer
