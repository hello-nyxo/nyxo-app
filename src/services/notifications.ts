import {
  targetKey,
  experimentDay,
  type Experiment,
  type CheckIn
} from '@helpers/evening'
import { eveningOf } from '@helpers/routine'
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

// A settings change may arrive while iOS is still scheduling an older plan.
// Serialize replacements so switching reminders off always wins.
let pending = Promise.resolve()
let revision = 0

export function rescheduleWindDownNotifications(
  targetForNight?: (night: Date) => BedtimeTarget,
  nightsAhead = 7,
  experiment?: Experiment,
  checks: Record<string, CheckIn> = {}
): Promise<void> {
  const request = ++revision
  pending = pending
    .then(async () => {
      if (Platform.OS === 'web' || request !== revision) return
      await Notifications.cancelAllScheduledNotificationsAsync()
      if (!targetForNight) return

      const now = new Date()
      let scheduled = 0
      // Before noon the first sleep day can already have passed.
      for (let i = 0; i <= nightsAhead + 1 && scheduled < nightsAhead; i += 1) {
        if (request !== revision) return
        const target = targetForNight(addDays(now, i))
        if (target.windDownStart <= now || checks[targetKey(target)]) continue
        scheduled++
        const bedtimeLabel = formatMinutes(
          target.bedtime.getHours() * 60 + target.bedtime.getMinutes()
        )
        await Notifications.scheduleNotificationAsync({
          content: {
            title: translate('NOTIFICATION.WINDDOWN_TITLE'),
            body:
              experiment && experimentDay(experiment, eveningOf(target.bedtime))
                ? translate('EVENING.prompt', {
                    habit: translate('RITUAL.' + experiment.habit),
                    bedtime: bedtimeLabel
                  })
                : translate('NOTIFICATION.WINDDOWN_BODY', {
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
    })
    .catch((error) => {
      console.warn('Failed to reschedule notifications', error)
    })
  return pending
}
