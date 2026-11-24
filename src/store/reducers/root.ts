import { combineReducers } from '@reduxjs/toolkit'
import calendarReducer from './calendar'
import nightsReducer from './nights'
import settingsReducer from './settings'
import tripsReducer from './trips'
import coachingReducer from './coaching'

const rootReducer = combineReducers({
  coaching: coachingReducer,
  calendar: calendarReducer,
  nights: nightsReducer,
  settings: settingsReducer,
  trips: tripsReducer
})

export default rootReducer
