import { sleepPattern } from '@helpers/evening'
import { patternText } from '@components/tonight/evening-ui'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated'
import styled from 'styled-components/native'
import translate from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { useHealthKit } from '@hooks/useHealthKit'
import {
  completeOnboarding,
  setGoalBedtime,
  setGoalWake,
  setNotificationsEnabled
} from '@reducers/settings'
import { groupIntoSleepNights } from '@helpers/sleep/consistency'
import { formatMinutes } from '@helpers/sleep/habitual'
import {
  analyzeSchedule,
  ScheduleAnalysis
} from '@helpers/sleep/recommendation'
import { goalDurationMinutes } from '@helpers/sleep/streak'
import { minutesToHoursString } from '@helpers/time'
import { palette } from '@styles/themes'
import AmbientBackground from '@components/AmbientBackground'
import GlassCard from '@components/GlassCard'
import GradientBorderCard from '@components/GradientBorderCard'
import GradientButton from '@components/GradientButton'
import Pill from '@components/Pill'
import TimeWheel from '@components/TimeWheel'
import { LineArtMoon } from '@components/art/LineArt'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'
import { requestNotificationPermission } from '../src/services/notifications'

type Step = 'welcome' | 'health' | 'reveal' | 'bedtime' | 'wake' | 'reminders'

/**
 * Paged onboarding. The reveal step only exists when HealthKit returned at
 * least five nights; accepting the recommendation skips the manual pickers.
 */
const OnboardingScreen = () => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { connect, sync, enabled } = useHealthKit()
  const rawNights = useAppSelector((state) => state.nights)
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)
  const notificationsEnabled = useAppSelector(
    (state) => state.settings.notificationsEnabled
  )
  const [step, setStep] = useState<Step>('welcome')
  const [busy, setBusy] = useState(false)
  const [analysis, setAnalysis] = useState<ScheduleAnalysis | undefined>()
  const [pattern, setPattern] = useState<ReturnType<typeof sleepPattern>>()

  const steps = useMemo<Step[]>(
    () => [
      'welcome',
      'health',
      ...(analysis ? (['reveal'] as Step[]) : []),
      'bedtime',
      'wake',
      'reminders'
    ],
    [analysis]
  )
  const index = steps.indexOf(step)
  const next = (to?: Step) => setStep(to ?? steps[index + 1])

  const [pendingAnalysis, setPendingAnalysis] = useState(false)

  const connectHealth = async () => {
    setBusy(true)
    if (enabled) await sync()
    else await connect()
    setBusy(false)
    // sync has dispatched into the store; analyse on the next render, once
    // rawNights reflects it.
    setPendingAnalysis(true)
  }

  useEffect(() => {
    if (!pendingAnalysis) return
    const records = groupIntoSleepNights(rawNights)
    const now = new Date()
    const found = analyzeSchedule(records, now)
    setPattern(sleepPattern(records, now))
    setAnalysis(found)
    if (found) {
      dispatch(setGoalBedtime(found.recommendedBedtimeMinutes))
      dispatch(setGoalWake(found.recommendedWakeMinutes))
    }
    setStep(found ? 'reveal' : 'bedtime')
    setPendingAnalysis(false)
  }, [pendingAnalysis, rawNights, dispatch])

  const enableNotifications = async () => {
    setBusy(true)
    const granted = await requestNotificationPermission()
    dispatch(setNotificationsEnabled(granted))
    setBusy(false)
  }

  const finish = () => {
    dispatch(completeOnboarding())
    router.replace('/')
  }

  const goalDuration = minutesToHoursString(
    goalDurationMinutes(goalBedtime, goalWake)
  )

  const renderStep = () => {
    switch (step) {
      case 'welcome':
        return (
          <>
            <Hero>
              <LineArtMoon size={220} />
              <Title>ONBOARDING.TITLE</Title>
              <Body>ONBOARDING.BODY</Body>
            </Hero>
            <GradientButton
              title="ONBOARDING.CONTINUE"
              variant="white"
              pill
              onPress={() => next()}
            />
          </>
        )

      case 'health':
        return (
          <>
            <StepHeading>ONBOARDING.HEALTH_TITLE</StepHeading>
            <Body>ONBOARDING.STEP_HEALTH_BODY</Body>
            <GlassCard style={{ marginTop: 18, alignItems: 'center' }}>
              <IconWrap>
                <SfIcon name="heart.fill" size={26} tint={palette.pink} />
              </IconWrap>
              <CardNote>
                {busy
                  ? translate('ONBOARDING.ANALYZING')
                  : translate('CONNECT_HEALTH_BODY')}
              </CardNote>
            </GlassCard>
            <GradientButton
              title={enabled ? 'ONBOARDING.CONTINUE' : 'CONNECT_HEALTH_BUTTON'}
              icon={enabled ? undefined : 'heart.fill'}
              disabled={busy}
              onPress={connectHealth}
              style={{ marginTop: 18 }}
            />
            {!enabled && (
              <GradientButton
                title="ONBOARDING.SKIP"
                variant="ghost"
                disabled={busy}
                onPress={() => next('bedtime')}
                style={{ marginTop: 10 }}
              />
            )}
          </>
        )

      case 'reveal':
        if (!analysis) return null
        return (
          <>
            <StepHeading>ONBOARDING.REVEAL_TITLE</StepHeading>
            <GlassCard style={{ marginTop: 14 }}>
              <BigFact adjustsFontSizeToFit numberOfLines={2}>
                {translate('ONBOARDING.REVEAL_WINDOW', {
                  start: formatMinutes(analysis.avgBedtimeMinutes),
                  end: formatMinutes(analysis.avgWakeMinutes)
                })}
              </BigFact>
              <FactRow>
                <Pill
                  tone="neutral"
                  icon="moon.zzz.fill"
                  label={translate('ONBOARDING.REVEAL_DURATION', {
                    duration: minutesToHoursString(analysis.avgDurationMinutes)
                  })}
                />
                <Pill
                  tone={
                    analysis.tier === 'regular'
                      ? 'violet'
                      : analysis.tier === 'fair'
                        ? 'amber'
                        : 'pink'
                  }
                  icon="waveform.path.ecg"
                  label={translate('ONBOARDING.REVEAL_REGULARITY', {
                    minutes: analysis.regularityMinutes
                  })}
                />
              </FactRow>
              {pattern && <TimingNote>{patternText(pattern)}</TimingNote>}
              <Footnote>
                {translate('ONBOARDING.BASED_ON', {
                  nights: analysis.nightsTracked
                })}
              </Footnote>
            </GlassCard>

            <RecommendWrap>
              <GradientBorderCard>
                <CardLabel>ONBOARDING.RECOMMEND_TITLE</CardLabel>
                <TimesRow>
                  <TimeBlock>
                    <TimeValue>
                      {formatMinutes(analysis.recommendedBedtimeMinutes)}
                    </TimeValue>
                    <TimeLabel>SCHEDULE.BEDTIME</TimeLabel>
                  </TimeBlock>
                  <SfIcon
                    name="arrow.right"
                    size={16}
                    tint={palette.textTertiary}
                  />
                  <TimeBlock>
                    <TimeValue>
                      {formatMinutes(analysis.recommendedWakeMinutes)}
                    </TimeValue>
                    <TimeLabel>SCHEDULE.WAKE</TimeLabel>
                  </TimeBlock>
                </TimesRow>
                <Reason>
                  {translate(
                    analysis.reason === 'keep'
                      ? 'ONBOARDING.RECOMMEND_KEEP'
                      : 'ONBOARDING.RECOMMEND_EXTEND',
                    {
                      duration: minutesToHoursString(
                        analysis.avgDurationMinutes
                      )
                    }
                  )}
                </Reason>
                <GradientButton
                  title="ONBOARDING.USE_RECOMMENDED"
                  icon="checkmark"
                  onPress={() => {
                    dispatch(setGoalBedtime(analysis.recommendedBedtimeMinutes))
                    dispatch(setGoalWake(analysis.recommendedWakeMinutes))
                    next('reminders')
                  }}
                  style={{ marginTop: 16 }}
                />
                <GradientButton
                  title="ONBOARDING.SET_CUSTOM"
                  variant="ghost"
                  onPress={() => next('bedtime')}
                  style={{ marginTop: 10 }}
                />
              </GradientBorderCard>
            </RecommendWrap>
          </>
        )

      case 'bedtime':
        return (
          <>
            <StepHeading>ONBOARDING.BEDTIME_TITLE</StepHeading>
            <Body>ONBOARDING.BEDTIME_BODY</Body>
            {!analysis && (
              <Footnote>{translate('ONBOARDING.NO_DATA_NOTE')}</Footnote>
            )}
            <GlassCard style={{ marginTop: 18, paddingVertical: 8 }}>
              <TimeWheel
                minutes={goalBedtime}
                onChange={(minutes) => dispatch(setGoalBedtime(minutes))}
              />
            </GlassCard>
            <GradientButton
              title="ONBOARDING.CONTINUE"
              onPress={() => next('wake')}
              style={{ marginTop: 18 }}
            />
          </>
        )

      case 'wake':
        return (
          <>
            <StepHeading>ONBOARDING.WAKE_TITLE</StepHeading>
            <Body>
              {translate('ONBOARDING.WAKE_BODY', { duration: goalDuration })}
            </Body>
            <GlassCard style={{ marginTop: 18, paddingVertical: 8 }}>
              <TimeWheel
                minutes={goalWake}
                onChange={(minutes) => dispatch(setGoalWake(minutes))}
              />
            </GlassCard>
            <GradientButton
              title="ONBOARDING.CONTINUE"
              onPress={() => next('reminders')}
              style={{ marginTop: 18 }}
            />
          </>
        )

      case 'reminders':
        return (
          <>
            <StepHeading>ONBOARDING.STEP_NOTIFICATIONS_TITLE</StepHeading>
            <Body>ONBOARDING.STEP_NOTIFICATIONS_BODY</Body>
            <GlassCard style={{ marginTop: 18, alignItems: 'center' }}>
              <IconWrap>
                <SfIcon name="bell.badge.fill" size={26} tint={palette.amber} />
              </IconWrap>
              <CardNote>
                {translate('BEDTIME.TONIGHT')} {formatMinutes(goalBedtime)} ·{' '}
                {translate('SCHEDULE.DURATION', { duration: goalDuration })}
              </CardNote>
            </GlassCard>
            {!notificationsEnabled && (
              <GradientButton
                title="ONBOARDING.ENABLE_NOTIFICATIONS"
                icon="bell.fill"
                disabled={busy}
                onPress={enableNotifications}
                style={{ marginTop: 18 }}
              />
            )}
            <GradientButton
              title="ONBOARDING.DONE"
              variant="white"
              pill
              onPress={finish}
              style={{ marginTop: notificationsEnabled ? 18 : 10 }}
            />
          </>
        )
    }
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 20,
          paddingTop: 72,
          paddingBottom: 32,
          flexGrow: 1
        }}>
        <Dots>
          {steps.map((name) => (
            <Dot
              key={name}
              $active={name === step}
              $done={steps.indexOf(name) < index}
            />
          ))}
        </Dots>
        <Animated.View
          key={step}
          entering={FadeInRight.duration(360).springify()}
          exiting={FadeOutLeft.duration(200)}>
          {renderStep()}
        </Animated.View>
      </ScrollView>
    </Screen>
  )
}

export default OnboardingScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
`

const Dots = styled.View`
  flex-direction: row;
  gap: 6px;
  margin-bottom: 26px;
`

const Dot = styled.View<{ $active: boolean; $done: boolean }>`
  height: 4px;
  flex: 1;
  border-radius: 2px;
  background-color: ${({ theme, $active, $done }) =>
    $active
      ? theme.accent
      : $done
        ? 'rgba(139,124,246,0.45)'
        : theme.BORDER_COLOR};
`

const Hero = styled.View`
  padding: 8px 8px 28px;
  align-items: center;
`

const Title = styled(TranslatedText)`
  margin-top: 18px;
  text-align: center;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 30px;
  letter-spacing: -0.5px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const StepHeading = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 28px;
  line-height: 34px;
  letter-spacing: -0.5px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Body = styled(TranslatedText)`
  margin-top: 10px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  line-height: 22px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const IconWrap = styled.View`
  width: 60px;
  height: 60px;
  border-radius: 20px;
  align-items: center;
  justify-content: center;
  background-color: ${({ theme }) => theme.accentSoft};
`

const CardNote = styled.Text`
  margin-top: 14px;
  text-align: center;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  line-height: 20px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const BigFact = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 22px;
  line-height: 28px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const FactRow = styled.View`
  margin-top: 12px;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
`

const TimingNote = styled.Text`
  margin-top: 14px;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  line-height: 21px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Footnote = styled.Text`
  margin-top: 10px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 13px;
  line-height: 18px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const CardLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const TimesRow = styled.View`
  margin-top: 12px;
  flex-direction: row;
  align-items: center;
  gap: 18px;
`

const TimeBlock = styled.View``

const TimeValue = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 40px;
  font-variant: tabular-nums;
  letter-spacing: -1px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const TimeLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const RecommendWrap = styled.View`
  margin-top: 12px;
`

const Reason = styled.Text`
  margin-top: 10px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  line-height: 22px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
