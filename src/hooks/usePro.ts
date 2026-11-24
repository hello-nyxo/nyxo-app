import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'expo-router'
import type { CustomerInfo } from 'react-native-purchases'
import { useAppSelector } from '@hooks/redux'
import { useIsTestBuild } from '@helpers/environment'
import {
  addCustomerInfoListener,
  getCustomerInfo,
  isProEntitled,
  isPurchasesConfigured
} from '../services/purchases'

type Hook = {
  isPro: boolean
  loading: boolean
  /** Runs the action if pro, otherwise routes to the paywall */
  requirePro: (action: () => void) => void
  refresh: () => Promise<void>
}

export const usePro = (): Hook => {
  const router = useRouter()
  const isTestBuild = useIsTestBuild()
  const devProUnlocked = useAppSelector(
    (state) => state.settings.devProUnlocked
  )
  const [info, setInfo] = useState<CustomerInfo | undefined>(undefined)
  const [loading, setLoading] = useState(isPurchasesConfigured())

  const refresh = useCallback(async () => {
    if (!isPurchasesConfigured()) {
      setLoading(false)
      return
    }
    setInfo(await getCustomerInfo())
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
    return addCustomerInfoListener(setInfo)
  }, [refresh])

  const isPro = isProEntitled(info) || (isTestBuild && devProUnlocked)

  const requirePro = useCallback(
    (action: () => void) => {
      if (isPro) {
        action()
      } else {
        router.push('/paywall')
      }
    },
    [isPro, router]
  )

  return { isPro, loading, requirePro, refresh }
}
