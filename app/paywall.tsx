import { useEffect, useState } from 'react'
import { Linking, ScrollView } from 'react-native'
import { useRouter } from 'expo-router'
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
import { usePro } from '@hooks/usePro'
import { useAppDispatch } from '@hooks/redux'
import { setDevProUnlocked } from '@reducers/settings'
import { useIsTestBuild } from '@helpers/environment'
import {
  getOfferings,
  isPurchasesConfigured,
  purchasePackage,
  restorePurchases
} from '../src/services/purchases'

const curve = { borderCurve: 'continuous' as const }

const BENEFITS = [
  { icon: 'book.fill', key: 'PAYWALL.BENEFIT_COACHING' },
  { icon: 'airplane', key: 'PAYWALL.BENEFIT_JETLAG' },
  { icon: 'chart.bar.fill', key: 'PAYWALL.BENEFIT_HISTORY' },
  { icon: 'moon.stars.fill', key: 'PAYWALL.BENEFIT_ADAPTIVE' }
]

const PaywallScreen = () => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { isPro, refresh } = usePro()
  const isTestBuild = useIsTestBuild()
  const [packages, setPackages] = useState<PurchasesPackage[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getOfferings().then((offerings) => {
      setPackages(offerings?.current?.availablePackages ?? [])
    })
  }, [])

  useEffect(() => {
    if (isPro) {
      router.back()
    }
  }, [isPro, router])

  const buy = async (pack: PurchasesPackage) => {
    setBusy(true)
    await purchasePackage(pack)
    await refresh()
    setBusy(false)
  }

  const restore = async () => {
    setBusy(true)
    await restorePurchases()
    await refresh()
    setBusy(false)
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}>
        <Animated.View entering={FadeInDown.duration(520).springify()}>
          <Hero>
            <LineArtFlower size={180} petals={7} />
            <Title>PAYWALL.TITLE</Title>
            <Subtitle>PAYWALL.SUBTITLE</Subtitle>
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
            title={`${pack.product.title} · ${pack.product.priceString}`}
            literal
            disabled={busy}
            onPress={() => buy(pack)}
            style={{ marginTop: 10 }}
          />
        ))}

        {!isPurchasesConfigured() && (
          <Unavailable>{translate('PAYWALL.UNAVAILABLE')}</Unavailable>
        )}

        {isTestBuild && !isPurchasesConfigured() && (
          <GradientButton
            title="Unlock Pro (test build)"
            literal
            icon="sparkles"
            onPress={() => {
              dispatch(setDevProUnlocked(true))
              router.back()
            }}
            style={{ marginTop: 10 }}
          />
        )}

        <TextButton onPress={restore} disabled={busy}>
          <TextButtonLabel>PAYWALL.RESTORE</TextButtonLabel>
        </TextButton>

        <LinksRow>
          <TextButton onPress={() => Linking.openURL(CONFIG.TERMS_LINK)}>
            <SmallLink>PAYWALL.TERMS</SmallLink>
          </TextButton>
          <TextButton onPress={() => Linking.openURL(CONFIG.PRIVACY_LINK)}>
            <SmallLink>PAYWALL.PRIVACY</SmallLink>
          </TextButton>
        </LinksRow>

        <TextButton onPress={() => router.back()}>
          <TextButtonLabel>PAYWALL.NOT_NOW</TextButtonLabel>
        </TextButton>
      </ScrollView>
    </Screen>
  )
}

export default PaywallScreen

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
  color: ${({ theme }) => theme.TERTIARY_TEXT_COLOR};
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
  color: ${palette.textTertiary};
`

const LinksRow = styled.View`
  flex-direction: row;
  justify-content: center;
  gap: 24px;
  margin-top: 4px;
`
