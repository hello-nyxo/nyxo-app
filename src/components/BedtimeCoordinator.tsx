import { FC, useEffect } from 'react'
import { AppState } from 'react-native'
import { useAppSelector } from '@hooks/redux'
import { store } from '@store/store'
import {
  selectBedtimeTarget,
  selectBedtimeTargetForNight
} from '@selectors/bedtime'
import { syncBedtimeActivity } from '../services/bedtime'
import { rescheduleWindDownNotifications } from '../services/notifications'

/**
 * Headless coordinator: whenever the app comes to the foreground (and once
 * a minute while open) it re-syncs the Live Activity with the current phase
 * and re-schedules the next nights' wind-down notifications, per
 * docs/Notifications.md. Renders nothing.
 */
const BedtimeCoordinator: FC = () => {
  const notificationsEnabled = useAppSelector(
    (state) => state.settings.notificationsEnabled
  )

  useEffect(() => {
    const sync = () => {
      const state = store.getState()
      syncBedtimeActivity(selectBedtimeTarget(state))
      if (notificationsEnabled) {
        rescheduleWindDownNotifications((night) =>
          selectBedtimeTargetForNight(state, night)
        )
      }
    }

    sync()
    const interval = setInterval(sync, 60 * 1000)
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') sync()
    })

    return () => {
      clearInterval(interval)
      subscription.remove()
    }
  }, [notificationsEnabled])

  return null
}

export default BedtimeCoordinator
