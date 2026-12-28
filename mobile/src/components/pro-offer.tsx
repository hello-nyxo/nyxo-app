import { useCallback, useEffect, useState } from 'react'
import { Linking, ScrollView, Text, View } from 'react-native'
import { Stack, useRouter } from 'expo-router'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import type { PurchasesPackage } from 'react-native-purchases'
import translate from '@config/i18n'
import CONFIG from '@config/Config'
import { palette } from '@styles/themes'
import AmbientBackground from '@components/AmbientBackground'
import GradientButton from '@components/GradientButton'
import { LineArtFlower } from '@components/art/LineArt'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'
import { updateAccess, usePro } from '@hooks/usePro'
import { useAppDispatch } from '@hooks/redux'
import { setDevProUnlocked } from '@reducers/settings'
import { useIsTestBuild } from '@helpers/environment'
import {
  isProEntitled,
  getOfferings,
  isPurchasesConfigured,
  purchasePackage,
  restorePurchases
} from '../services/purchases'

const curve = { borderCurve: 'continuous' as const }

const BENEFITS = [
  { icon: 'book.fill', key: 'PAYWALL.BENEFIT_COACHING' },
  { icon: 'airplane', key: 'PAYWALL.BENEFIT_JETLAG' },
  { icon: 'chart.bar.fill', key: 'PAYWALL.BENEFIT_HABITS' }
]

type Context = 'course' | 'trip'

export function LockedFeature({ context }: { context: Context }) {
  // A direct link can already be in a native modal. Keep just one presentation
  // and let the parent render the requested feature as soon as access changes.
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ProOffer context={context} />
    </>
  )
}

export function ProOffer({ context }: { context?: Context }) {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { isPro } = usePro()
  const isTestBuild = useIsTestBuild()
  const [packages, setPackages] = useState<PurchasesPackage[]>([])
  const [busy, setBusy] = useState(false)

  const configured = isPurchasesConfigured()
  const [loading, setLoading] = useState(configured)
  const [message, setMessage] = useState('')
  const close = useCallback(() => {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [router])

  const load = useCallback(async () => {
    setLoading(true)
    const offerings = await getOfferings()
    const plans = offerings?.current?.availablePackages ?? []
    setPackages(
      plans.filter(
        (pack) =>
          (pack.packageType === 'ANNUAL' &&
            pack.product.subscriptionPeriod === 'P1Y') ||
          (pack.packageType === 'MONTHLY' &&
            pack.product.subscriptionPeriod === 'P1M')
      )
    )
    setLoading(false)
  }, [])

  useEffect(() => {
    if (configured) void load()
  }, [configured, load])
  useEffect(() => {
    if (!context && isPro) close()
  }, [context, isPro, close])

  const checkout = async (pack?: PurchasesPackage) => {
    setBusy(true)
    setMessage('')
    try {
      const info = pack ? await purchasePackage(pack) : await restorePurchases()
      if (!info) {
        // A cancelled purchase is silent. Restore has no cancellation result.
        if (!pack) setMessage('PAYWALL.RESTORE_FAILED')
      } else {
        updateAccess(info)
        if (!isProEntitled(info))
          setMessage(pack ? 'PAYWALL.PENDING' : 'PAYWALL.NO_ACCESS')
      }
    } catch {
      setMessage(pack ? 'PAYWALL.FAILED' : 'PAYWALL.RESTORE_FAILED')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}>
        <Animated.View entering={FadeInDown.duration(520).springify()}>
          <Hero>
            <LineArtFlower size={116} petals={7} />
            <Title>PAYWALL.TITLE</Title>
            <Subtitle>
              {context ? 'RITUAL.' + context : 'PAYWALL.SUBTITLE'}
            </Subtitle>
          </Hero>
        </Animated.View>

        <Benefits>
          {BENEFITS.map((benefit, index) => (
            <Animated.View
              key={benefit.key}
              entering={FadeInDown.duration(380)
                .delay(140 + index * 60)
                .springify()}>
              <BenefitRow>
                <BenefitIconWrap style={curve}>
                  <SfIcon name={benefit.icon} size={16} tint="#C9BFFF" />
                </BenefitIconWrap>
                <BenefitText>{benefit.key}</BenefitText>
              </BenefitRow>
            </Animated.View>
          ))}
        </Benefits>

        {packages.map((pack) => (
          <GradientButton
            key={pack.identifier}
            title={translate(
              pack.packageType === 'ANNUAL' ? 'PAYWALL.YEAR' : 'PAYWALL.MONTH',
              { price: pack.product.priceString }
            )}
            literal
            disabled={busy}
            onPress={() => checkout(pack)}
            style={{ marginTop: 10 }}
          />
        ))}

        {packages.length > 0 && (
          <Unavailable>{translate('PAYWALL.RENEWS')}</Unavailable>
        )}
        {loading && <Unavailable>{translate('PAYWALL.LOADING')}</Unavailable>}
        {configured && !loading && packages.length === 0 && (
          <>
            <Unavailable>{translate('PAYWALL.NO_PLANS')}</Unavailable>
            <TextButton disabled={busy} onPress={load}>
              <TextButtonLabel>PAYWALL.RETRY</TextButtonLabel>
            </TextButton>
          </>
        )}
        {message && (
          <Unavailable accessibilityLiveRegion="polite">
            {translate(message)}
          </Unavailable>
        )}
        {!configured && !isTestBuild && (
          <Unavailable>{translate('PAYWALL.UNAVAILABLE')}</Unavailable>
        )}

        {isTestBuild && !configured && (
          <>
            <View
              style={{
                padding: 14,
                gap: 7,
                backgroundColor: palette.surfaceRaised,
                borderRadius: 16,
                marginTop: 16
              }}>
              <Text style={{ color: '#cdc6ea', textAlign: 'center' }}>
                {translate('RITUAL.preview')}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-evenly',
                  gap: 10,
                  flexWrap: 'wrap'
                }}>
                <Text
                  style={{
                    color: palette.text,
                    fontWeight: '600',
                    fontSize: 16
                  }}>
                  {translate('RITUAL.month')}
                </Text>
                <Text
                  style={{
                    color: palette.text,
                    fontWeight: '600',
                    fontSize: 16
                  }}>
                  {translate('RITUAL.year')}
                </Text>
              </View>
              <Text
                style={{ color: '#c7c0e0', textAlign: 'center', fontSize: 12 }}>
                {translate('RITUAL.demo')}
              </Text>
            </View>
            <GradientButton
              title="RITUAL.test"
              icon="sparkles"
              onPress={() => {
                dispatch(setDevProUnlocked(true))
              }}
              style={{ marginTop: 10 }}
            />
          </>
        )}

        {configured && (
          <TextButton onPress={() => checkout()} disabled={busy}>
            <TextButtonLabel>PAYWALL.RESTORE</TextButtonLabel>
          </TextButton>
        )}

        <LinksRow>
          <TextButton onPress={() => Linking.openURL(CONFIG.TERMS_LINK)}>
            <SmallLink>PAYWALL.TERMS</SmallLink>
          </TextButton>
          <TextButton onPress={() => Linking.openURL(CONFIG.PRIVACY_LINK)}>
            <SmallLink>PAYWALL.PRIVACY</SmallLink>
          </TextButton>
        </LinksRow>

        <TextButton disabled={busy} onPress={close}>
          <TextButtonLabel>PAYWALL.NOT_NOW</TextButtonLabel>
        </TextButton>
      </ScrollView>
    </Screen>
  )
}

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const Hero = styled.View`
  padding: 12px 8px 4px;
  align-items: center;
`

const Title = styled(TranslatedText)`
  margin-top: 14px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 30px;
  letter-spacing: -0.5px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Subtitle = styled(TranslatedText)`
  margin-top: 8px;
  text-align: center;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  line-height: 22px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const Benefits = styled.View`
  margin: 22px 0px 16px;
  gap: 12px;
`

const BenefitRow = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 12px;
`

const BenefitIconWrap = styled.View`
  width: 34px;
  height: 34px;
  border-radius: 11px;
  align-items: center;
  justify-content: center;
  background-color: ${({ theme }) => theme.accentSoft};
`

const BenefitText = styled(TranslatedText)`
  flex: 1;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Unavailable = styled.Text`
  margin-top: 14px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 13px;
  text-align: center;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const TextButton = styled.TouchableOpacity`
  margin-top: 12px;
  align-items: center;
`

const TextButtonLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  color: #b9aeff;
`

const SmallLink = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${palette.textSecondary};
`

const LinksRow = styled.View`
  flex-direction: row;
  justify-content: center;
  gap: 24px;
  margin-top: 4px;
`
