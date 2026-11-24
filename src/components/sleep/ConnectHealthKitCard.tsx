import { FC } from 'react'
import { Alert } from 'react-native'
import styled from 'styled-components/native'
import { useHealthKit } from '@hooks/useHealthKit'
import translate from '@config/i18n'
import GradientBorderCard from '@components/GradientBorderCard'
import GradientButton from '@components/GradientButton'
import TranslatedText from '@components/TranslatedText'

/**
 * Shown until the user has granted HealthKit access. The one-tap path from
 * empty app to real data — so it gets the one gradient border on screen.
 */
const ConnectHealthKitCard: FC = () => {
  const { enabled, connect } = useHealthKit()

  if (enabled || process.env.EXPO_OS !== 'ios') {
    return null
  }

  const onConnect = async () => {
    const granted = await connect()
    if (!granted) {
      Alert.alert(
        translate('CONNECT_HEALTH_FAILED_TITLE'),
        translate('CONNECT_HEALTH_FAILED_BODY')
      )
    }
  }

  return (
    <GradientBorderCard>
      <Title>CONNECT_HEALTH_TITLE</Title>
      <Body>CONNECT_HEALTH_BODY</Body>
      <GradientButton
        title="CONNECT_HEALTH_BUTTON"
        icon="heart.fill"
        onPress={onConnect}
        style={{ marginTop: 16 }}
      />
    </GradientBorderCard>
  )
}

export default ConnectHealthKitCard

const Title = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Body = styled(TranslatedText)`
  margin-top: 6px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  line-height: 20px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
