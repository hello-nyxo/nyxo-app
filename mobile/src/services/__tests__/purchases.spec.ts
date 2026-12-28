import Purchases, {
  CustomerInfo,
  PurchasesPackage
} from 'react-native-purchases'
import {
  initPurchases,
  isProEntitled,
  getCustomerInfo,
  getOfferings,
  purchasePackage,
  restorePurchases,
  addCustomerInfoListener
} from '../purchases'

jest.mock('@config/Config', () => ({
  __esModule: true,
  default: { REVENUE_CAT: 'test_fixture', PRO_ENTITLEMENT_KEY: 'pro' }
}))

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  LOG_LEVEL: { DEBUG: 1 },
  default: {
    configure: jest.fn(),
    setLogLevel: jest.fn(),
    getCustomerInfo: jest.fn(),
    getOfferings: jest.fn(),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(),
    addCustomerInfoUpdateListener: jest.fn(),
    removeCustomerInfoUpdateListener: jest.fn()
  }
}))

const sdk = jest.mocked(Purchases)
const active = {
  entitlements: { active: { pro: {} } }
} as unknown as CustomerInfo
const pack = { identifier: 'annual' } as PurchasesPackage

beforeAll(() => initPurchases())

test('configures once and accepts only active pro', () => {
  initPurchases()
  expect(sdk.configure).toHaveBeenCalledTimes(1)
  expect(isProEntitled(active)).toBe(true)
  expect(isProEntitled(undefined)).toBe(false)
  expect(
    isProEntitled({
      entitlements: { active: { legacy: {} }, all: { pro: {} } }
    } as unknown as CustomerInfo)
  ).toBe(false)
})

test('returns the updated subscription after a purchase or restore', async () => {
  sdk.purchasePackage.mockResolvedValueOnce({
    customerInfo: active
  } as Awaited<ReturnType<typeof Purchases.purchasePackage>>)
  sdk.restorePurchases.mockResolvedValueOnce(active)
  expect(isProEntitled(await purchasePackage(pack))).toBe(true)
  expect(sdk.purchasePackage).toHaveBeenCalledWith(pack)
  expect(isProEntitled(await restorePurchases())).toBe(true)
})

test('dismissed checkout is distinct from a billing failure', async () => {
  sdk.purchasePackage.mockRejectedValueOnce({ userCancelled: true })
  await expect(purchasePackage(pack)).resolves.toBeUndefined()
  sdk.purchasePackage.mockRejectedValueOnce(new Error('billing'))
  await expect(purchasePackage(pack)).rejects.toThrow('billing')
})

test('network failures do not produce fake offers or grant access', async () => {
  const err = new Error('offline')
  sdk.restorePurchases.mockRejectedValueOnce(err)
  sdk.getCustomerInfo.mockRejectedValueOnce(err)
  sdk.getOfferings.mockRejectedValueOnce(err)
  await expect(restorePurchases()).resolves.toBeUndefined()
  await expect(getCustomerInfo()).resolves.toBeUndefined()
  await expect(getOfferings()).resolves.toBeUndefined()
})

test('unsubscribes the same customer listener on cleanup', () => {
  const listener = jest.fn()
  const remove = addCustomerInfoListener(listener)
  expect(sdk.addCustomerInfoUpdateListener).toHaveBeenCalledWith(listener)
  remove()
  expect(sdk.removeCustomerInfoUpdateListener).toHaveBeenCalledWith(listener)
})
