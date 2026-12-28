import { useCallback, useEffect } from 'react'
import { AppState } from 'react-native'
import { useRouter } from 'expo-router'
import type { CustomerInfo } from 'react-native-purchases'
import { useAppSelector } from '@hooks/redux'
import { selectPro, setSubscribed } from '@reducers/access'
import { store } from '@store/store'
import {
  addCustomerInfoListener,
  getCustomerInfo,
  isProEntitled
} from '../services/purchases'

let revision = 0

export function updateAccess(info: CustomerInfo | undefined) {
  revision++
  store.dispatch(setSubscribed(isProEntitled(info)))
}

export function usePurchaseUpdates() {
  useEffect(() => {
    const refresh = async () => {
      const current = ++revision
      const info = await getCustomerInfo()
      // A purchase, restore or newer foreground event takes precedence.
      if (current === revision) updateAccess(info)
    }
    const remove = addCustomerInfoListener(updateAccess)
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') void refresh()
    })
    void refresh()
    return () => {
      revision++
      subscription.remove()
      remove()
    }
  }, [])
}

export const usePro = () => {
  const router = useRouter()
  const isPro = useAppSelector(selectPro)
  const loading = useAppSelector((state) => state.access.loading)
  const requirePro = useCallback(
    (action: () => void) => {
      if (isPro) action()
      else if (!loading) router.push('/paywall')
    },
    [isPro, loading, router]
  )
  return { isPro, loading, requirePro }
}
