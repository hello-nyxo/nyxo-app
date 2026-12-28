import { getLocales } from 'expo-localization'
import { I18nManager } from 'react-native'
import { I18n, Scope, TranslateOptions } from 'i18n-js'
import memoize from 'lodash/memoize'
import { enUS, fi } from 'date-fns/locale'
import { format } from 'date-fns'
import en from '../translations/en.json'
import fiTranslations from '../translations/fi.json'

const i18n = new I18n({ en, fi: fiTranslations })
i18n.defaultLocale = 'en'
i18n.enableFallback = true

const findBestAvailableLanguage = (
  availableLanguages: string[]
): { languageTag: string; isRTL: boolean } | undefined => {
  for (const locale of getLocales()) {
    const languageTag = locale.languageCode
    if (languageTag && availableLanguages.includes(languageTag)) {
      return {
        languageTag,
        isRTL: locale.textDirection === 'rtl'
      }
    }
  }

  return undefined
}

export const setI18nConfig = (): void => {
  const fallback = { languageTag: 'en', isRTL: false }

  const { languageTag, isRTL } =
    findBestAvailableLanguage(['en', 'fi']) || fallback

  if (translate?.cache.clear) translate.cache.clear()
  I18nManager.forceRTL(isRTL)

  i18n.locale = languageTag
}

const translate = memoize(
  (key?: Scope, config?: TranslateOptions | undefined) =>
    i18n.t(key ?? '', config),
  (key?: Scope, config?: TranslateOptions | undefined) =>
    config ? key + JSON.stringify(config) : key
)

export const getCurrentLocale = (): string => i18n.locale

export const localizedFormat = (date: Date, f: string): string => {
  return format(date, f, {
    locale: i18n.locale === 'fi' ? fi : enUS
  })
}

export default translate
