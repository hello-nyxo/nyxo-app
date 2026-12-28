import { configureStore } from '@reduxjs/toolkit'
import root from '@reducers/root'
import { connectHealth, refreshHealth } from '../health-sync'
import { readHealth, requestSleepPermission } from '../healthkit'
import { exampleRecaps } from '@helpers/sleep/recap-example'

jest.mock('../healthkit', () => ({
  readHealth: jest.fn(),
  requestSleepPermission: jest.fn()
}))
const read = jest.mocked(readHealth)
const request = jest.mocked(requestSleepPermission)
const full = { recaps: exampleRecaps(new Date()), nights: [], partial: false }
test('coalesces reads while requesting access, keeps last read on error, clears on successful empty result', async () => {
  const store = configureStore({ reducer: root })
  await store.dispatch(refreshHealth)
  expect(read).not.toHaveBeenCalled()
  request.mockResolvedValue(true)
  read.mockResolvedValue(full)
  await Promise.all([
    store.dispatch(connectHealth),
    store.dispatch(connectHealth),
    store.dispatch(refreshHealth)
  ])
  expect(request).toHaveBeenCalledTimes(1)
  expect(read).toHaveBeenCalledTimes(1)
  expect(read.mock.calls[0][2]).toBe(true)
  read.mockRejectedValueOnce(new Error('locked'))
  await Promise.all([
    store.dispatch(refreshHealth),
    store.dispatch(refreshHealth)
  ])
  expect(read).toHaveBeenCalledTimes(2)
  expect(store.getState().health.status).toBe('failed')
  expect(store.getState().health.recaps).toHaveLength(28)
  read.mockResolvedValueOnce({ ...full, recaps: [] })
  await store.dispatch(refreshHealth)
  expect(store.getState().health.recaps).toEqual([])
})
