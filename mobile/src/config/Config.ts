import Constants from 'expo-constants'

const expoConfig = Constants.expoConfig?.extra || {}

const getEnvVar = (key: string, fallback = ''): string => {
  return expoConfig[key] || process.env[key] || fallback
}

export const CONFIG = {
  SENTRY_DSN: getEnvVar('SENTRY_DSN'),
  REVENUE_CAT: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',

  PRIVACY_LINK: 'https://nyxo.app/privacy/',
  TERMS_LINK: 'https://nyxo.app/terms/',

  MANAGE_IOS:
    'https://buy.itunes.apple.com/WebObjects/MZFinance.woa/wa/manageSubscriptions',
  MANAGE_ANDROID:
    'https://play.google.com/store/account/subscriptions?package=fi.nyxo.app',

  PRO_ENTITLEMENT_KEY: 'pro'
}

export default CONFIG
