import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { connectHealth, refreshHealth } from '../services/health-sync'

export const useHealthKit = () => {
  const dispatch = useAppDispatch()
  const enabled = useAppSelector((s) => s.settings.healthKitEnabled)
  const syncing = useAppSelector((s) => s.health.status === 'reading')
  const sync = useCallback(() => dispatch(refreshHealth), [dispatch])
  const connect = useCallback(() => dispatch(connectHealth), [dispatch])
  return { enabled, syncing, sync, connect }
}
