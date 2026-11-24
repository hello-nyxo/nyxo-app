import { useEffect, useMemo, useState } from 'react'
import { ScrollView } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import * as Haptics from 'expo-haptics'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import { differenceInMinutes, parseISO } from 'date-fns'
import translate, { localizedFormat } from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { getMonthOfNights } from '@reducers/nights'
import { setSelectedDay } from '@reducers/calendar'
import { selectBedtimeTarget } from '@selectors/bedtime'
import { getPhase } from '@helpers/bedtime'
import { groupIntoSleepNights } from '@helpers/sleep/consistency'
import { computeStreak, summarizeRecentDays } from '@helpers/sleep/streak'
import { palette } from '@styles/themes'
import AmbientBackground from '@components/AmbientBackground'
import GlassCard from '@components/GlassCard'
import GradientButton from '@components/GradientButton'
import { OrbitalOrnament } from '@components/art/LineArt'
import ConnectHealthKitCard from '@components/sleep/ConnectHealthKitCard'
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
  const [now, setNow] = useState(() => new Date())
  const target = useAppSelector((state) => selectBedtimeTarget(state, now))
  const nights = useAppSelector(getMonthOfNights)
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)
  const [windDownStarted, setWindDownStarted] = useState(false)

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30 * 1000)
    hasActiveActivity().then(setWindDownStarted)
    return () => clearInterval(interval)
  }, [])

  const phase = getPhase(target, now)
  const overtime = phase === 'overtime'
  const minutesToBed = differenceInMinutes(target.bedtime, now)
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
  }

  const stopNow = async () => {
    await stopWindDown()
    setWindDownStarted(false)
  }

  const openNight = (date: string) => {
    dispatch(setSelectedDay(parseISO(date).toISOString()))
    router.push({ pathname: '/night/[date]', params: { date } })
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <TopRow>
          <DateLine>{localizedFormat(now, 'cccc dd MMMM')}</DateLine>
          <StreakBadge nights={streak} />
        </TopRow>

        <ConnectHealthKitCard />

        <Animated.View entering={FadeInDown.duration(420).springify()}>
          <HeroCard
            style={curve}
            colors={
              overtime ? palette.heroOvertimeGradient : palette.heroGradient
            }
            locations={[0, 0.55, 1]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}>
            <Ornament pointerEvents="none">
              <OrbitalOrnament size={220} opacity={overtime ? 0.35 : 0.6} />
            </Ornament>
            <HeroTopRow>
              <SfIcon
                name={overtime ? 'moon.fill' : 'moon.stars.fill'}
                size={18}
                tint={overtime ? '#FF9DBA' : '#C9BFFF'}
              />
              <HeroLabel>
                {overtime ? 'BEDTIME.PAST' : 'BEDTIME.TONIGHT'}
              </HeroLabel>
              <Link href="/schedule" asChild>
                <ChangeButton style={curve} hitSlop={8}>
                  <SfIcon name="pencil" size={11} tint="#C9BFFF" />
                  <ChangeText>SCHEDULE.CHANGE</ChangeText>
                </ChangeButton>
              </Link>
            </HeroTopRow>
            <HeroTime>{bedtimeLabel}</HeroTime>
            <HeroBody>
              {overtime
                ? translate('BEDTIME.OVERTIME_BODY', {
                    minutes: Math.abs(minutesToBed)
                  })
                : translate('BEDTIME.COUNTDOWN_BODY', {
                    hours: Math.floor(Math.max(minutesToBed, 0) / 60),
                    minutes: Math.max(minutesToBed, 0) % 60
                  })}
            </HeroBody>
            {target.trip && (
              <TripChip style={curve}>
                <SfIcon name="airplane" size={11} tint="#C9BFFF" />
                <TripChipText>
                  {translate('JETLAG.ACTIVITY_SUBTITLE', {
                    day: target.trip.day,
                    total: target.trip.totalDays,
                    destination: target.trip.destination
                  })}
                </TripChipText>
              </TripChip>
            )}
            {!overtime &&
              (windDownStarted || phase === 'winddown' ? (
                <GradientButton
                  title="BEDTIME.STOP_WINDDOWN"
                  variant="ghost"
                  onPress={stopNow}
                  style={{ marginTop: 20 }}
                />
              ) : (
                <GradientButton
                  title="BEDTIME.START_WINDDOWN"
                  icon="moon.zzz.fill"
                  onPress={startNow}
                  style={{ marginTop: 20 }}
                />
              ))}
          </HeroCard>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.duration(420).delay(70).springify()}>
          <GlassCard>
            <CardLabel>WEEK_STRIP.TITLE</CardLabel>
            <StripWrap>
              <WeekStrip days={week} onSelectDay={openNight} />
            </StripWrap>
            <Hint>WEEK_STRIP.HINT</Hint>
          </GlassCard>
        </Animated.View>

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
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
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

const HeroCard = styled(LinearGradient)`
  padding: 22px 20px;
  border-radius: 24px;
  border: 1px solid rgba(178, 160, 255, 0.2);
  overflow: hidden;
  box-shadow: 0px 14px 34px rgba(60, 30, 140, 0.35);
`

const Ornament = styled.View`
  position: absolute;
  top: -40px;
  right: -60px;
`

const HeroTopRow = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 8px;
`

const HeroLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: rgba(244, 241, 255, 0.72);
`

const HeroTime = styled.Text`
  margin-top: 6px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 64px;
  font-variant: tabular-nums;
  letter-spacing: -1.5px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const HeroBody = styled.Text`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  line-height: 21px;
  color: rgba(244, 241, 255, 0.72);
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
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(178, 160, 255, 0.25);
`

const ChangeText = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
  color: #c9bfff;
`
