import { Alert, Linking, ScrollView, Switch } from 'react-native'
import { useRouter } from 'expo-router'
import * as Application from 'expo-application'
import styled, { useTheme } from 'styled-components/native'
import translate from '@config/i18n'
import CONFIG from '@config/Config'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { useHealthKit } from '@hooks/useHealthKit'
import { usePro } from '@hooks/usePro'
import { setDevProUnlocked, setNotificationsEnabled } from '@reducers/settings'
import AmbientBackground from '@components/AmbientBackground'
import GlassCard from '@components/GlassCard'
import ScheduleEditor from '@components/schedule/ScheduleEditor'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'
import { useIsTestBuild } from '@helpers/environment'
import { palette } from '@styles/themes'
import { saveManualNight } from '../../../src/services/healthkit'
import { subDays, set } from 'date-fns'
import { requestNotificationPermission } from '../../../src/services/notifications'

const switchColors = {
  trackColor: { false: palette.surfaceRaised, true: palette.violet },
  ios_backgroundColor: palette.surfaceRaised
}

const ProfileScreen = () => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const theme = useTheme()
  const { enabled: healthKitEnabled, connect, sync } = useHealthKit()
  const isTestBuild = useIsTestBuild()
  const { isPro } = usePro()
  const notificationsEnabled = useAppSelector(
    (state) => state.settings.notificationsEnabled
  )
  const devProUnlocked = useAppSelector(
    (state) => state.settings.devProUnlocked
  )

  const toggleNotifications = async (value: boolean) => {
    if (value) {
      const granted = await requestNotificationPermission()
      dispatch(setNotificationsEnabled(granted))
    } else {
      dispatch(setNotificationsEnabled(false))
    }
  }

  const addSampleNights = async () => {
    const now = new Date()
    for (let i = 1; i <= 7; i += 1) {
      const evening = subDays(now, i)
      const start = set(evening, {
        hours: 22,
        minutes: 45 + i * 5,
        seconds: 0,
        milliseconds: 0
      })
      const end = set(subDays(now, i - 1), {
        hours: 6,
        minutes: 30 + (i % 4) * 10,
        seconds: 0,
        milliseconds: 0
      })
      await saveManualNight(start, end)
    }
    await sync()
  }

  const manageSubscription = () => {
    if (isPro) {
      Linking.openURL(
        process.env.EXPO_OS === 'ios'
          ? CONFIG.MANAGE_IOS
          : CONFIG.MANAGE_ANDROID
      )
    } else {
      router.push('/paywall')
    }
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 6, paddingBottom: 32 }}>
        <SectionTitle>PROFILE_SECTION.DATA</SectionTitle>
        <GlassCard style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
          <Row
            onPress={async () => {
              if (!(await connect()))
                Alert.alert(
                  translate('CONNECT_HEALTH_FAILED_TITLE'),
                  translate('CONNECT_HEALTH_FAILED_BODY')
                )
              else
                Alert.alert(
                  translate('PROFILE_SECTION.HEALTH'),
                  translate('MORNING.access')
                )
            }}>
            <RowLabel>PROFILE_SECTION.HEALTH</RowLabel>
            <RowActionText>
              {healthKitEnabled ? 'MORNING.update' : 'PROFILE_SECTION.CONNECT'}
            </RowActionText>
          </Row>
          <Divider />
          <Row>
            <RowLabel>PROFILE_SECTION.NOTIFICATIONS</RowLabel>
            <Switch
              {...switchColors}
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
            />
          </Row>
          <Divider />
          <Row onPress={() => router.push('/data')}>
            <RowLabel>DATA.title</RowLabel>
            <SfIcon name="externaldrive" size={20} tint={theme.accent} />
          </Row>
          <Divider />
          <Row onPress={() => router.push('/coach-report')}>
            <RowLabel>COACH_REPORT.title</RowLabel>
            <SfIcon name="square.and.arrow.up" size={20} tint={theme.accent} />
          </Row>
          <Divider />
          <Row onPress={() => router.push('/quiet')}>
            <RowLabel>EVENING.quiet</RowLabel>
            <SfIcon name="moon.circle" size={20} tint={theme.accent} />
          </Row>
          {isTestBuild && healthKitEnabled && (
            <>
              <Divider />
              <Row onPress={addSampleNights}>
                <RowLabel>PROFILE_SECTION.SAMPLE_DATA</RowLabel>
                <SfIcon name="plus.circle" size={18} tint={theme.accent} />
              </Row>
            </>
          )}
        </GlassCard>

        <SectionTitle>SCHEDULE.TITLE</SectionTitle>
        <ScheduleEditor />

        <SectionTitle>PROFILE_SECTION.SUBSCRIPTION</SectionTitle>
        <GlassCard style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
          <Row onPress={manageSubscription}>
            <RowLabel>
              {isPro ? 'PROFILE_SECTION.PRO_ACTIVE' : 'PAYWALL.TITLE'}
            </RowLabel>
            <RowActionText>
              {isPro ? 'PROFILE_SECTION.MANAGE' : 'PROFILE_SECTION.UPGRADE'}
            </RowActionText>
          </Row>
          {isTestBuild && (
            <>
              <Divider />
              <Row>
                <RowLabel>PROFILE_SECTION.PRO_TOGGLE</RowLabel>
                <Switch
                  {...switchColors}
                  value={devProUnlocked}
                  onValueChange={(value) => {
                    dispatch(setDevProUnlocked(value))
                  }}
                />
              </Row>
            </>
          )}
        </GlassCard>

        <SectionTitle>PROFILE_SECTION.ABOUT</SectionTitle>
        <GlassCard style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
          <Row onPress={() => Linking.openURL(CONFIG.PRIVACY_LINK)}>
            <RowLabel>PAYWALL.PRIVACY</RowLabel>
            <SfIcon
              name="chevron.right"
              size={13}
              tint={theme.TERTIARY_TEXT_COLOR}
            />
          </Row>
          <Divider />
          <Row onPress={() => Linking.openURL(CONFIG.TERMS_LINK)}>
            <RowLabel>PAYWALL.TERMS</RowLabel>
            <SfIcon
              name="chevron.right"
              size={13}
              tint={theme.TERTIARY_TEXT_COLOR}
            />
          </Row>
        </GlassCard>

        <Version selectable>
          {translate('PROFILE_SECTION.VERSION')}{' '}
          {Application.nativeApplicationVersion ?? '2.0.0'}
        </Version>
      </ScrollView>
    </Screen>
  )
}

export default ProfileScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const SectionTitle = styled(TranslatedText)`
  margin-top: 14px;
  margin-left: 4px;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const Row = styled.TouchableOpacity`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 0px;
`

const RowLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const RowActionText = styled(TranslatedText)`
  flex-shrink: 1;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 14px;
  color: #b9aeff;
`

const Divider = styled.View`
  height: 1px;
  background-color: ${({ theme }) => theme.HAIRLINE_COLOR};
`

const Version = styled.Text`
  margin-top: 16px;
  text-align: center;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme }) => theme.TERTIARY_TEXT_COLOR};
`
