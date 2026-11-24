import { useCallback, useEffect, useState } from 'react'
import { subDays } from 'date-fns'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { addNights } from '@reducers/nights'
import { setHealthKitEnabled } from '@reducers/settings'
import {
  isHealthKitAvailable,
  querySleepNights,
  requestSleepPermission
} from '../services/healthkit'

const SYNC_DAYS_BACK = 35

type Hook = {
  available: boolean
  enabled: boolean
  syncing: boolean
  connect: () => Promise<boolean>
  sync: () => Promise<void>
}

export const useHealthKit = (): Hook => {
  const dispatch = useAppDispatch()
  const enabled = useAppSelector((state) => state.settings.healthKitEnabled)
  const [syncing, setSyncing] = useState(false)

  const sync = useCallback(async () => {
    setSyncing(true)
    try {
      const nights = await querySleepNights(
        subDays(new Date(), SYNC_DAYS_BACK),
        new Date()
      )
      if (nights.length > 0) {
        dispatch(addNights(nights))
      }
    } finally {
      setSyncing(false)
    }
  }, [dispatch])

  const connect = useCallback(async () => {
    const granted = await requestSleepPermission()
    if (granted) {
      dispatch(setHealthKitEnabled(true))
      await sync()
    }
    return granted
  }, [dispatch, sync])

  useEffect(() => {
    if (enabled) {
      sync()
    }
  }, [enabled, sync])

  return {
    available: isHealthKitAvailable(),
    enabled,
    syncing,
    connect,
    sync
  }
}
