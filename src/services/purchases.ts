import { Platform } from 'react-native'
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
  if (!purchases || configured || !CONFIG.REVENUE_CAT) return
  try {
    purchases.configure({ apiKey: CONFIG.REVENUE_CAT })
    configured = true
  } catch (error) {
    console.warn('RevenueCat configure failed', error)
  }
}

export const isPurchasesConfigured = (): boolean => configured

export const isProEntitled = (info: CustomerInfo | undefined): boolean => {
  if (!info) return false
  return (
    CONFIG.PRO_ENTITLEMENT_KEY in info.entitlements.active ||
    CONFIG.LEGACY_ENTITLEMENT_KEY in info.entitlements.active
  )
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
    if (!cancelled) {
      console.warn('Purchase failed', error)
    }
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
