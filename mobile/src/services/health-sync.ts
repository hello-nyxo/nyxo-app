import { startOfDay, subDays } from 'date-fns'
import type { Dispatch as AppDispatch } from '@reduxjs/toolkit'
import type { RootState } from '@store/store'
import { reading, failed, received } from '@reducers/health'
import { setHealthKitEnabled } from '@reducers/settings'
import { readHealth, requestSleepPermission } from './healthkit'

// A permission sheet backgrounds the app. A foreground read must join, not
// race, the read initiated by that sheet.
let current: Promise<void> | undefined
let authorization: Promise<boolean> | undefined
type State = () => RootState
export const refreshHealth = (
  dispatch: AppDispatch,
  state: State
): Promise<void> => {
  if (authorization) return authorization.then(() => undefined)
  if (!state().settings.healthKitEnabled) return Promise.resolve()
  return read(dispatch, state)
}
function read(dispatch: AppDispatch, state: State) {
  if (current) return current
  dispatch(reading())
  const now = new Date()
  current = readHealth(
    startOfDay(subDays(now, 35)),
    now,
    !!state().settings.recapRequested
  )
    .then((snapshot) => {
      dispatch(received({ ...snapshot, updated: +now }))
    })
    .catch(() => {
      dispatch(failed())
    })
    .finally(() => {
      current = undefined
    })
  return current
}
export const connectHealth = (
  dispatch: AppDispatch,
  state: State
): Promise<boolean> => {
  if (authorization) return authorization
  authorization = (async () => {
    if (!(await requestSleepPermission())) return false
    // The sheet completed. HealthKit does not reveal which reads were allowed.
    if (current) await current
    dispatch(setHealthKitEnabled(true))
    await read(dispatch, state)
    return true
  })().finally(() => {
    authorization = undefined
  })
  return authorization
}
