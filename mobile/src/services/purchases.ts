import { Platform } from 'react-native'
import { hasReleaseCourse } from '../data/coaching'
import { acceptsKey } from '@helpers/access'
import CONFIG from '@config/Config'
import type {
  CustomerInfo,
  PurchasesOfferings,
  PurchasesPackage
} from 'react-native-purchases'

type PurchasesModule = typeof import('react-native-purchases').default

let cachedModule: PurchasesModule | null | undefined
let configured = false

const getModule = (): PurchasesModule | undefined => {
  if (Platform.OS === 'web') return undefined
  if (cachedModule !== undefined) return cachedModule ?? undefined
  try {
    cachedModule = require('react-native-purchases').default
  } catch {
    cachedModule = null
  }
  return cachedModule ?? undefined
}

export const initPurchases = (): void => {
  const purchases = getModule()
  if (
    !purchases ||
    configured ||
    !acceptsKey(CONFIG.REVENUE_CAT, Platform.OS, __DEV__, hasReleaseCourse)
  )
    return
  try {
    if (__DEV__)
      void purchases.setLogLevel(
        require('react-native-purchases').LOG_LEVEL.DEBUG
      )
    purchases.configure({ apiKey: CONFIG.REVENUE_CAT })
    configured = true
  } catch (error) {
    console.warn('RevenueCat configure failed', error)
  }
}

export const isPurchasesConfigured = (): boolean => configured

export const isProEntitled = (info: CustomerInfo | undefined): boolean => {
  return !!info?.entitlements.active[CONFIG.PRO_ENTITLEMENT_KEY]
}

export const getCustomerInfo = async (): Promise<CustomerInfo | undefined> => {
  const purchases = getModule()
  if (!purchases || !configured) return undefined
  try {
    return await purchases.getCustomerInfo()
  } catch {
    return undefined
  }
}

export const getOfferings = async (): Promise<
  PurchasesOfferings | undefined
> => {
  const purchases = getModule()
  if (!purchases || !configured) return undefined
  try {
    return await purchases.getOfferings()
  } catch {
    return undefined
  }
}

export const purchasePackage = async (
  pack: PurchasesPackage
): Promise<CustomerInfo | undefined> => {
  const purchases = getModule()
  if (!purchases || !configured) return undefined
  try {
    const result = await purchases.purchasePackage(pack)
    return result.customerInfo
  } catch (error) {
    const cancelled =
      typeof error === 'object' &&
      error != null &&
      'userCancelled' in error &&
      (error as { userCancelled?: boolean }).userCancelled
    if (!cancelled) throw error
    return undefined
  }
}

export const restorePurchases = async (): Promise<CustomerInfo | undefined> => {
  const purchases = getModule()
  if (!purchases || !configured) return undefined
  try {
    return await purchases.restorePurchases()
  } catch {
    return undefined
  }
}

export const addCustomerInfoListener = (
  listener: (info: CustomerInfo) => void
): (() => void) => {
  const purchases = getModule()
  if (!purchases || !configured) return () => undefined
  purchases.addCustomerInfoUpdateListener(listener)
  return () => purchases.removeCustomerInfoUpdateListener(listener)
}
