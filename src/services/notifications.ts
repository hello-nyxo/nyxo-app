import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { addDays } from 'date-fns'
import { BedtimeTarget } from '@helpers/bedtime'
import translate from '@config/i18n'
import { formatMinutes } from '@helpers/sleep/habitual'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false
  })
})

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    const settings = await Notifications.getPermissionsAsync()
    if (settings.granted) return true
    const request = await Notifications.requestPermissionsAsync()
    return request.granted
  } catch {
    return false
  }
}

/**
 * Replace all scheduled wind-down reminders with the next few nights'.
 * Called on every app foreground per docs/Notifications.md, so drifting
 * targets (jet lag shifts) stay correct without a server.
 */
export const rescheduleWindDownNotifications = async (
  targetForNight: (night: Date) => BedtimeTarget,
  nightsAhead = 3
): Promise<void> => {
  if (Platform.OS === 'web') return
  try {
    await Notifications.cancelAllScheduledNotificationsAsync()

    const now = new Date()
    for (let i = 0; i < nightsAhead; i += 1) {
      const target = targetForNight(addDays(now, i))
      if (target.windDownStart <= now) continue

      const bedtimeLabel = formatMinutes(
        target.bedtime.getHours() * 60 + target.bedtime.getMinutes()
      )
      await Notifications.scheduleNotificationAsync({
        content: {
          title: translate('NOTIFICATION.WINDDOWN_TITLE'),
          body: translate('NOTIFICATION.WINDDOWN_BODY', {
            bedtime: bedtimeLabel
          }),
          data: { type: 'winddown' }
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: target.windDownStart
        }
      })
    }
  } catch (error) {
    console.warn('Failed to reschedule notifications', error)
  }
}
