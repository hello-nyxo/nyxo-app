import {
  readHealth,
  requestSleepPermission,
  saveManualNight
} from '../healthkit'
import * as HealthKit from '@kingstinct/react-native-healthkit'

jest.mock('@helpers/environment', () => ({ isTestBuild: false }))
jest.mock('@kingstinct/react-native-healthkit', () => ({
  requestAuthorization: jest.fn().mockResolvedValue(true),
  queryCategorySamples: jest.fn(),
  queryQuantitySamples: jest.fn(),
  queryStatisticsCollectionForQuantity: jest.fn(),
  saveCategorySample: jest.fn()
}))

test('device release requests permission to read only the recap types', async () => {
  expect(await requestSleepPermission()).toBe(true)
  expect(HealthKit.requestAuthorization).toHaveBeenCalledWith({
    toRead: [
      'HKCategoryTypeIdentifierSleepAnalysis',
      'HKQuantityTypeIdentifierHeartRate',
      'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
      'HKQuantityTypeIdentifierAppleSleepingWristTemperature',
      'HKQuantityTypeIdentifierRespiratoryRate',
      'HKQuantityTypeIdentifierAppleExerciseTime'
    ]
  })
})

test('device release refuses to write sample nights', async () => {
  await expect(
    saveManualNight(new Date(0), new Date(3600000))
  ).resolves.toEqual([])
  expect(HealthKit.saveCategorySample).not.toHaveBeenCalled()
})

const sleep = HealthKit.queryCategorySamples as jest.Mock
const quantity = HealthKit.queryQuantitySamples as jest.Mock
const stats = HealthKit.queryStatisticsCollectionForQuantity as jest.Mock
const startDate = new Date(2026, 11, 20, 23)
const endDate = new Date(2026, 11, 21, 7)
const row = { uuid: 'n', startDate, endDate, value: 3 }

beforeEach(() => {
  jest.clearAllMocks()
  sleep.mockResolvedValue([row])
  quantity.mockResolvedValue([{ startDate, endDate, quantity: 52 }])
  stats.mockResolvedValue([
    { startDate: new Date(2026, 11, 20), sumQuantity: { quantity: 38 } }
  ])
})

test('imports explicit units for all metrics and matches exercise to the preceding day', async () => {
  const result = await readHealth(startDate, endDate, true)
  expect(result.recaps[0]).toMatchObject({
    exercise: 38,
    heart: 52,
    minutes: 480
  })
  expect(quantity.mock.calls.map((c) => c[1].unit)).toEqual([
    'count/min',
    'ms',
    'degC',
    'count/min'
  ])
  expect(stats.mock.calls[0][4]).toEqual({
    filter: { date: { startDate: new Date(2026, 11, 20), endDate: startDate } },
    unit: 'min'
  })
})
test('missing permission is not a zero and one unavailable type does not erase the night', async () => {
  quantity.mockRejectedValueOnce(new Error('unavailable'))
  stats.mockResolvedValue([{ startDate }])
  const result = await readHealth(startDate, endDate, true)
  expect(result.partial).toBe(true)
  expect(result.recaps[0].heart).toBeUndefined()
  expect(result.recaps[0].exercise).toBeUndefined()
  expect(result.recaps[0].hrv).toBe(52)
})
test('old sleep-only connections stay sleep-only until a new request', async () => {
  const result = await readHealth(startDate, endDate, false)
  expect(result.recaps[0].minutes).toBe(480)
  expect(quantity).not.toHaveBeenCalled()
  expect(stats).not.toHaveBeenCalled()
})
test('invalid or unknown samples never trigger unbounded queries', async () => {
  sleep.mockResolvedValue([
    { ...row, value: 7 },
    { ...row, endDate: startDate }
  ])
  expect((await readHealth(startDate, endDate, true)).recaps).toHaveLength(0)
  expect(quantity).not.toHaveBeenCalled()
})

test('pairs multiple nights with their own readings and handles bedtime after midnight', async () => {
  const later = new Date(2026, 11, 22, 1)
  const wake = new Date(2026, 11, 22, 8)
  sleep.mockResolvedValue([
    row,
    { uuid: 'b', startDate: later, endDate: wake, value: 5 }
  ])
  quantity.mockResolvedValue([
    { startDate, endDate, quantity: 52 },
    { startDate: later, endDate: wake, quantity: 58 }
  ])
  stats.mockResolvedValue([
    { startDate: new Date(2026, 11, 20), sumQuantity: { quantity: 38 } },
    { startDate: new Date(2026, 11, 21), sumQuantity: { quantity: 16 } }
  ])
  const result = await readHealth(startDate, wake, true)
  expect(result.recaps).toMatchObject([
    { date: '2026-12-21', heart: 52, exercise: 38, minutes: 480 },
    { date: '2026-12-22', heart: 58, exercise: 16, minutes: 420 }
  ])
  expect(quantity.mock.calls[0][1].filter.OR).toHaveLength(2)
  expect(stats.mock.calls[0][4].filter.OR[1].date.endDate).toEqual(
    new Date(2026, 11, 22)
  )
})
