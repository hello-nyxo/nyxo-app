import health from './health'
import evenings from './evenings'
import routine from './routine'
import access from './access'
import {
  combineReducers,
  createAction,
  type UnknownAction
} from '@reduxjs/toolkit'
import calendarReducer from './calendar'
import nightsReducer from './nights'
import settingsReducer from './settings'
import tripsReducer from './trips'
import coachingReducer from './coaching'

const slices = combineReducers({
  health,
  access,
  evenings,
  routine,
  coaching: coachingReducer,
  calendar: calendarReducer,
  nights: nightsReducer,
  settings: settingsReducer,
  trips: tripsReducer
})

/** Removes everything Nyxo saved. Apple Health and purchases are untouched. */
export const eraseEverything = createAction('data/erase')

const rootReducer = (
  state: ReturnType<typeof slices> | undefined,
  action: UnknownAction
) => {
  if (!state || !eraseEverything.match(action)) return slices(state, action)
  const fresh = slices(undefined, action)
  return {
    ...fresh,
    access: state.access,
    settings: {
      ...fresh.settings,
      onboardingCompleted: state.settings.onboardingCompleted
    }
  }
}

export default rootReducer
