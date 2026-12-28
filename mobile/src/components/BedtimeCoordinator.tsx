import { addDays } from 'date-fns'
import {
  publishEvenings,
  manageBlocking,
  endActivity
} from '../../modules/bedtime-activity'
import { targetKey } from '@helpers/evening'
import { refreshHealth } from '../services/health-sync'
import { selectPro } from '@reducers/access'
import { FC, useEffect } from 'react'
import { AppState } from 'react-native'
import { useAppSelector } from '@hooks/redux'
import { store } from '@store/store'
import {
  selectDisplayedTarget,
  selectBedtimeTargetForNight
} from '@selectors/bedtime'
import { syncBedtimeActivity } from '../services/bedtime'
import { rescheduleWindDownNotifications } from '../services/notifications'

// Update the activity on the clock. Replace reminders only on settings
// changes or foreground, never in the middle of a minute's delivery.
const BedtimeCoordinator: FC = () => {
  const pro = useAppSelector(selectPro)
  const settings = useAppSelector((state) => state.settings)
  const trip = useAppSelector((state) => state.trips.activeTrip)
  const { experiment, checks } = useAppSelector((state) => state.evenings)
  const notificationsEnabled = settings.notificationsEnabled

  useEffect(() => {
    if (!settings.onboardingCompleted) return
    const activity = () => {
      const current = selectDisplayedTarget(store.getState(), new Date())
      if (checks[targetKey(current)]) void endActivity()
      else void syncBedtimeActivity(current)
    }
    const sync = () => {
      const state = store.getState()
      activity()
      const now = new Date()
      const pairs = Array.from({ length: 9 }, (_, i) =>
        selectBedtimeTargetForNight(state, addDays(now, i))
      )
        .filter((t) => +t.bedtime + 90 * 60000 > +now && !checks[targetKey(t)])
        .flatMap((t) => [+t.windDownStart, +t.bedtime])
      void publishEvenings(pairs)
      void manageBlocking(
        'sync',
        settings.goalBedtimeMinutes,
        settings.windDownMinutes
      )
      void rescheduleWindDownNotifications(
        notificationsEnabled
          ? (night) => selectBedtimeTargetForNight(state, night)
          : undefined,
        7,
        experiment,
        checks
      )
    }

    sync()
    const interval = setInterval(activity, 60 * 1000)
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') sync()
    })

    return () => {
      clearInterval(interval)
      subscription.remove()
    }
  }, [
    experiment,
    checks,
    settings.onboardingCompleted,
    notificationsEnabled,
    pro,
    trip,
    settings.goalBedtimeMinutes,
    settings.windDownMinutes,
    settings.goalWakeMinutes
  ])

  useEffect(() => {
    if (!settings.healthKitEnabled || !settings.onboardingCompleted) return
    const refresh = () => store.dispatch(refreshHealth)
    void refresh()
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') void refresh()
    })
    // A watch can backfill a whole night after Nyxo opened. The native
    // observer only sees samples starting after registration, missing those.
    const timer = setInterval(() => {
      const now = new Date()
      const last = store.getState().health.updated
      if (
        AppState.currentState === 'active' &&
        now.getHours() >= 4 &&
        now.getHours() < 13 &&
        (!last || +now - last >= 90000)
      )
        void refresh()
    }, 120000)
    return () => {
      clearInterval(timer)
      subscription.remove()
    }
  }, [settings.healthKitEnabled, settings.onboardingCompleted])

  return null
}

export default BedtimeCoordinator
