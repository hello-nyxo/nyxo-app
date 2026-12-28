import * as Notifications from 'expo-notifications'
import { buildTarget } from '@helpers/bedtime'
import { rescheduleWindDownNotifications } from '../notifications'

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('scheduled'),
  SchedulableTriggerInputTypes: { DATE: 'date' }
}))

const sdk = jest.mocked(Notifications)
const target = (day: Date) => buildTarget(1350, 60, day)

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 21, 7))
})
afterEach(() => {
  jest.useRealTimers()
})

test('queues seven future evenings even when the app opens in the morning', async () => {
  await rescheduleWindDownNotifications(target)
  expect(sdk.scheduleNotificationAsync).toHaveBeenCalledTimes(7)
  const calls = sdk.scheduleNotificationAsync.mock.calls
  expect(calls[0][0].trigger).toMatchObject({
    date: new Date(2026, 11, 21, 21, 30)
  })
  expect(calls[6][0].trigger).toMatchObject({
    date: new Date(2026, 11, 27, 21, 30)
  })
})
test('disabling reminders clears pending dates and supersedes the older request', async () => {
  const first = rescheduleWindDownNotifications(target)
  const last = rescheduleWindDownNotifications()
  await Promise.all([first, last])
  expect(sdk.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1)
  expect(sdk.scheduleNotificationAsync).not.toHaveBeenCalled()
})

test('the experiment prompt stops after seven evenings and skips lights-out check-ins', async () => {
  await rescheduleWindDownNotifications(
    target,
    7,
    { start: '2026-12-21', habit: 'read' },
    { '2026-12-21': { at: 10, goal: 10 } }
  )
  const calls = sdk.scheduleNotificationAsync.mock.calls
  expect(calls).toHaveLength(7)
  expect(calls[0][0].trigger).toMatchObject({
    date: new Date(2026, 11, 22, 21, 30)
  })
  expect(calls[0][0].content.body).toContain('Read a few pages')
  expect(calls[6][0].content.body).not.toContain('Read a few pages')
})
