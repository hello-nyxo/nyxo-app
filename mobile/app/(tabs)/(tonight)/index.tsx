import { MorningHome } from '@components/sleep/morning'
import {
  Door,
  Tap,
  words,
  ui,
  span,
  patternText
} from '@components/tonight/evening-ui'
import { useReview } from '@hooks/useReview'
import { markBedtime } from '@reducers/evenings'
import { minutesLeft, wakeFor, dayKey } from '@helpers/evening'
import { useEffect, useMemo, useState } from 'react'
import { Alert, ScrollView, Text, View } from 'react-native'
import { Link, Stack, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import { parseISO } from 'date-fns'
import translate, { localizedFormat } from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { getMonthOfNights } from '@reducers/nights'
import { setSelectedDay } from '@reducers/calendar'
import { useEvening } from '@hooks/useEvening'
import { usePlaceUpdates } from '@hooks/usePlace'
import { goalDurationMinutes } from '@helpers/sleep/streak'
import { minutesToHoursString } from '@helpers/time'
import { formatMinutes } from '@helpers/sleep/habitual'
import { getPhase } from '@helpers/bedtime'
import { groupIntoSleepNights } from '@helpers/sleep/consistency'
import { computeStreak, summarizeRecentDays } from '@helpers/sleep/streak'
import { fonts, palette } from '@styles/themes'
import AmbientBackground from '@components/AmbientBackground'
import GlassCard from '@components/GlassCard'
import GradientButton from '@components/GradientButton'
import NightSky, { useShore } from '@components/tonight/night-sky'
import { RoutineCard } from '@components/tonight/routine-card'
import StreakBadge from '@components/tonight/StreakBadge'
import WeekStrip from '@components/tonight/WeekStrip'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'
import { startWindDownNow, stopWindDown } from '../../../src/services/bedtime'
import { hasActiveActivity } from '../../../modules/bedtime-activity'

const curve = { borderCurve: 'continuous' as const }

const selectionTap = () => {
  if (process.env.EXPO_OS === 'ios') {
    Haptics.selectionAsync().catch(() => undefined)
  }
}

const TonightScreen = () => {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const shore = useShore()
  usePlaceUpdates()
  const { now, target, evening } = useEvening()
  const {
    week: report,
    pattern,
    checks,
    experiment,
    day
  } = useReview(evening, now)
  const key = dayKey(evening)
  const check = checks[key]
  const nights = useAppSelector(getMonthOfNights)
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)
  const wake = target.trip
    ? (target.bedtime.getHours() * 60 +
        target.bedtime.getMinutes() +
        goalDurationMinutes(goalBedtime, goalWake)) %
      1440
    : goalWake
  const wakeLabel = formatMinutes(wake)
  const windowMinutes = Math.max(
    0,
    Math.round((+wakeFor(target.bedtime, wake) - +target.bedtime) / 60000)
  )
  const [windDownStarted, setWindDownStarted] = useState(false)

  useEffect(() => {
    void hasActiveActivity().then(setWindDownStarted)
  }, [now])

  const phase = getPhase(target, now)
  const overtime = phase === 'overtime'
  const minutesToBed = minutesLeft(target.bedtime, now)
  const budget = minutesLeft(target.windDownStart, now)
  const mark = () => {
    selectionTap()
    dispatch(
      markBedtime({
        key,
        check: check ? undefined : { at: Date.now(), goal: +target.bedtime }
      })
    )
    if (!check) void stopNow()
  }
  const bedtimeLabel = localizedFormat(target.bedtime, 'HH:mm')

  const sleepNights = useMemo(() => groupIntoSleepNights(nights), [nights])
  const week = useMemo(
    () => summarizeRecentDays(sleepNights, goalBedtime, goalWake, 7, now),
    [sleepNights, goalBedtime, goalWake, now]
  )
  const streak = useMemo(
    () => computeStreak(sleepNights, goalBedtime, now),
    [sleepNights, goalBedtime, now]
  )

  const startNow = async () => {
    selectionTap()
    const started = await startWindDownNow(target)
    setWindDownStarted(started)
    if (!started) Alert.alert(translate('RITUAL.activity'))
  }

  const stopNow = async () => {
    await stopWindDown(target)
    setWindDownStarted(false)
  }

  const openNight = (date: string) => {
    dispatch(setSelectedDay(parseISO(date).toISOString()))
    router.push({ pathname: '/night/[date]', params: { date } })
  }

  const morning =
    process.env.EXPO_OS === 'ios' && now.getHours() >= 4 && now.getHours() < 13
  // In the morning last night leads, so the countdown moves below the recap.
  const time = (
    <>
      <HeroLabel>
        {check
          ? 'EVENING.saved'
          : overtime
            ? 'BEDTIME.PAST'
            : budget
              ? 'EVENING.available'
              : 'EVENING.untilBed'}
      </HeroLabel>
      <HeroTime
        adjustsFontSizeToFit
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}>
        {check
          ? localizedFormat(new Date(check.at), 'HH:mm')
          : overtime
            ? bedtimeLabel
            : span(budget || minutesToBed)}
      </HeroTime>
      <HeroBody>
        {check
          ? words('loggedAt', {
              time: localizedFormat(new Date(check.goal), 'HH:mm')
            })
          : overtime
            ? translate('RITUAL.late', {
                minutes: Math.floor((+now - +target.bedtime) / 60000)
              })
            : words('bedBy', {
                time: bedtimeLabel
              })}
      </HeroBody>
    </>
  )
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: translate(morning ? 'MORNING.title' : 'TAB.TONIGHT')
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View>
          <NightSky now={now} chip={56} />
          <TopRow pointerEvents="box-none">
            <DateLine pointerEvents="none">
              {localizedFormat(evening, 'cccc d MMMM')}
            </DateLine>
            <Link href="/schedule" asChild>
              <ChangeButton
                style={curve}
                hitSlop={8}
                accessibilityRole="button">
                <SfIcon name="slider.horizontal.3" size={14} tint="#f4f1ff" />
                <ChangeText>SCHEDULE.CHANGE</ChangeText>
              </ChangeButton>
            </Link>
          </TopRow>
          {!morning && (
            <View pointerEvents="none" style={{ marginTop: 20 }}>
              {time}
            </View>
          )}
          <View pointerEvents="none" style={{ height: shore }} />
        </View>

        {morning && <MorningHome now={now} />}
        <View style={{ paddingVertical: 6 }}>
          {morning && <View style={{ marginBottom: 20 }}>{time}</View>}
          <View>
            <TopRow>
              {[
                [
                  'moon.stars.fill',
                  'wind',
                  localizedFormat(target.windDownStart, 'HH:mm')
                ],
                [
                  'bed.double.fill',
                  'window',
                  minutesToHoursString(windowMinutes)
                ],
                ['sunrise.fill', 'wake', wakeLabel]
              ].map(([icon, key, time]) => (
                <View
                  key={key}
                  style={{ alignItems: 'center', gap: 5, flex: 1 }}>
                  <SfIcon
                    name={icon}
                    tint={key === 'wake' ? '#ffcf98' : '#bcb3ff'}
                    size={18}
                  />
                  <Text
                    style={{
                      color: '#afa9ca',
                      fontFamily: fonts.medium,
                      fontSize: 12,
                      textAlign: 'center'
                    }}>
                    {translate('RITUAL.' + key)}
                  </Text>
                  <Text
                    style={{
                      color: palette.text,
                      fontFamily: fonts.bold,
                      fontSize: 16,
                      fontVariant: ['tabular-nums']
                    }}>
                    {time}
                  </Text>
                </View>
              ))}
            </TopRow>
            {target.trip && (
              <TripChip style={curve}>
                <SfIcon name="airplane" size={13} tint="#C9BFFF" />
                <TripChipText>
                  {translate('JETLAG.ACTIVITY_SUBTITLE', {
                    day: target.trip.day,
                    total: target.trip.totalDays,
                    destination: target.trip.destination
                  })}
                </TripChipText>
              </TripChip>
            )}
            {!check &&
              !overtime &&
              (windDownStarted || minutesToBed <= 480) && (
                <GradientButton
                  title={windDownStarted ? 'EVENING.unpin' : 'EVENING.pin'}
                  variant="ghost"
                  icon="moon.zzz.fill"
                  onPress={windDownStarted ? stopNow : startNow}
                  style={{ marginTop: 18 }}
                />
              )}
          </View>
        </View>

        <RoutineCard evening={evening} />
        {(check || minutesToBed <= 360) && (
          <Tap
            soft
            label={words(check ? 'undo' : 'lightsOut')}
            onPress={mark}
          />
        )}
        <View style={ui.tile}>
          <Door
            title={
              day && experiment ? words('day', { n: day }) : words('review')
            }
            hint={
              day && experiment
                ? translate('RITUAL.' + experiment.habit)
                : pattern
                  ? patternText(pattern)
                  : report.marked
                    ? words('week', { n: report.marked })
                    : words('intro')
            }
            icon="calendar.badge.clock"
            onPress={() => router.push('/review')}
          />
          <View style={{ height: 1, backgroundColor: '#342d50' }} />
          <Door
            title={words('quiet')}
            hint={words('pause')}
            icon="moon.circle"
            onPress={() => router.push('/quiet')}
          />
        </View>
        {sleepNights.length > 0 && (
          <Animated.View
            entering={FadeInDown.duration(420).delay(70).springify()}>
            <GlassCard>
              <TopRow>
                <CardLabel>WEEK_STRIP.TITLE</CardLabel>
                <StreakBadge nights={streak} />
              </TopRow>
              <StripWrap>
                <WeekStrip days={week} onSelectDay={openNight} />
              </StripWrap>
              <Hint>WEEK_STRIP.HINT</Hint>
            </GlassCard>
          </Animated.View>
        )}

        <Animated.View
          entering={FadeInDown.duration(420).delay(140).springify()}>
          <Link href="/jetlag" asChild>
            <JetlagPressable>
              <GlassCard
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  paddingVertical: 18
                }}>
                <JetlagIcon style={curve}>
                  <SfIcon name="airplane" size={18} tint="#C9BFFF" />
                </JetlagIcon>
                <JetlagContent>
                  <CardLabel>JETLAG.TITLE</CardLabel>
                  <CardBody>
                    {target.trip
                      ? translate('JETLAG.ACTIVE_BODY', {
                          destination: target.trip.destination
                        })
                      : translate('JETLAG.EMPTY_BODY')}
                  </CardBody>
                </JetlagContent>
                <SfIcon
                  name="chevron.right"
                  size={14}
                  tint={palette.textTertiary}
                />
              </GlassCard>
            </JetlagPressable>
          </Link>
        </Animated.View>
      </ScrollView>
    </Screen>
  )
}

export default TonightScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const TopRow = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
`

const DateLine = styled.Text`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  color: rgba(244, 241, 255, 0.86);
`

const JetlagPressable = styled.TouchableOpacity``

const JetlagIcon = styled.View`
  width: 40px;
  height: 40px;
  border-radius: 13px;
  align-items: center;
  justify-content: center;
  background-color: ${({ theme }) => theme.accentSoft};
`

const JetlagContent = styled.View`
  flex: 1;
`

const CardLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const CardBody = styled.Text`
  margin-top: 4px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  line-height: 21px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const StripWrap = styled.View`
  margin-top: 16px;
`

const Hint = styled(TranslatedText)`
  margin-top: 14px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  line-height: 17px;
  color: ${({ theme }) => theme.TERTIARY_TEXT_COLOR};
`

const HeroLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: rgba(244, 241, 255, 0.72);
`

const HeroTime = styled.Text`
  margin-top: 6px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 54px;
  width: 61%;
  font-variant: tabular-nums;
  letter-spacing: -1.5px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const HeroBody = styled.Text`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 13px;
  line-height: 18px;
  color: #f8f6ff;
`

const TripChip = styled.View`
  margin-top: 12px;
  align-self: flex-start;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  background-color: rgba(139, 124, 246, 0.24);
`

const TripChipText = styled.Text`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
  color: #c9bfff;
`

const ChangeButton = styled.TouchableOpacity`
  margin-left: auto;
  flex-direction: row;
  align-items: center;
  gap: 5px;
  padding: 8px 11px;
  border-radius: 999px;
  background-color: rgba(23, 19, 45, 0.5);
`

const ChangeText = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
  color: #c9bfff;
`
