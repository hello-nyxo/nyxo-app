import { useMemo, useRef, useState } from 'react'
import { ExampleTrip, TripGlobe } from '@components/scenes/trip-globe'
import { FlatList, ScrollView, Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import translate, { localizedFormat } from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { usePro } from '@hooks/usePro'
import { endTrip } from '@reducers/trips'
import { buildShiftPlan } from '@helpers/jetlag'
import {
  buildAgenda,
  localOffset,
  type Agenda,
  type Leg
} from '@helpers/trip-agenda'
import { face } from '@helpers/trip-clock'
import AmbientBackground from '@components/AmbientBackground'
import GradientButton from '@components/GradientButton'
import TranslatedText from '@components/TranslatedText'

const curve = { borderCurve: 'continuous' as const }

/** Bed and wake times for the night that starts on this day, plus a hint. */
function rowText(leg: Leg, agenda: Agenda) {
  const { start, end } = leg.night
  // Both ends of a night read on the clock of the place it is spent in.
  const at = leg.phase === 'home' ? agenda.zones.home : agenda.zones.away
  const clock = (time: number) => face(time, localOffset(agenda, time)).clock
  const light = leg.cues.find((c) => c.kind === 'light')
  const { departure, landing } = agenda.flight
  return {
    sleep: { bed: face(start, at).clock, wake: face(end, at).clock },
    note:
      leg.phase === 'travel'
        ? translate('JETLAG.FLIGHT_TIMES', {
            departure: face(departure, agenda.zones.home).clock,
            landing: clock(landing)
          })
        : light
          ? translate('JETLAG.LIGHT_AT', { time: clock(light.start) })
          : ''
  }
}

const JetlagScreen = () => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { requirePro, isPro } = usePro()
  const trip = useAppSelector((state) => state.trips.activeTrip)
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)

  const list = useRef<FlatList<Leg>>(null)
  const [picked, select] = useState<string>()
  const plan = useMemo(
    () =>
      isPro && trip ? buildShiftPlan(trip, goalBedtime, goalWake) : undefined,
    [isPro, trip, goalBedtime, goalWake]
  )
  const agenda = useMemo(
    () => trip && plan && buildAgenda(trip, plan, goalBedtime, goalWake),
    [trip, plan, goalBedtime, goalWake]
  )
  const [now] = useState(Date.now)
  const legs = agenda?.legs ?? []
  const live = legs.findIndex((l) => now >= l.start && now < l.end)
  const chosen = legs.findIndex((l) => l.date === picked)
  // Before the trip, open on the flight. It explains the plan best.
  const current =
    chosen >= 0
      ? chosen
      : live >= 0
        ? live
        : legs.findIndex((l) => l.phase === 'travel')
  const choose = (index: number) => select(legs[index]?.date)
  const planTrip = () => {
    requirePro(() => router.push('/jetlag/new'))
  }

  const renderDay = ({ item, index }: { item: Leg; index: number }) => {
    if (!agenda) return null
    const selected = index === current
    const { sleep, note } = rowText(item, agenda)
    return (
      <Animated.View
        entering={FadeInDown.duration(360)
          .delay(Math.min(index, 8) * 50)
          .springify()}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected }}
          onPress={() => {
            choose(index)
            list.current?.scrollToOffset({ offset: 0, animated: true })
          }}>
          <DayRow style={curve} $highlight={selected}>
            <DayColumn>
              <DayDate $highlight={selected}>
                {localizedFormat(
                  new Date(`${item.date}T12:00:00`),
                  'ccc dd MMM'
                )}
                {item.phase === 'travel' &&
                  ' · ' + translate('JETLAG.TRAVEL_DAY')}
              </DayDate>
              <DayHint>{note}</DayHint>
            </DayColumn>
            <DayTimes>
              <DayBedtime $highlight={selected}>{sleep.bed}</DayBedtime>
              <DayWake>{sleep.wake}</DayWake>
            </DayTimes>
          </DayRow>
        </Pressable>
      </Animated.View>
    )
  }

  if (!trip || !plan || !agenda) {
    return (
      <Screen>
        <ScrollView contentInsetAdjustmentBehavior="automatic">
          <Empty>
            <EmptyTitle>JETLAG.EMPTY_TITLE</EmptyTitle>
            <ExampleTrip bed={goalBedtime} wake={goalWake} />
            <EmptyBody>JETLAG.EMPTY_LONG</EmptyBody>
            <GradientButton
              title="JETLAG.PLAN_TRIP"
              icon="airplane.departure"
              onPress={planTrip}
              style={{ alignSelf: 'stretch' }}
            />
          </Empty>
        </ScrollView>
      </Screen>
    )
  }

  return (
    <Screen>
      <FlatList
        ref={list}
        contentInsetAdjustmentBehavior="automatic"
        data={legs}
        keyExtractor={(item) => item.date}
        renderItem={renderDay}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 24 }}
        ListHeaderComponent={
          <TripSummary>
            <TripDestination>{trip.destination}</TripDestination>
            <TripMeta>
              {translate(
                plan.direction === 'advance'
                  ? 'JETLAG.SUMMARY_ADVANCE'
                  : 'JETLAG.SUMMARY_DELAY',
                {
                  hours: Math.abs(plan.deltaMinutes) / 60,
                  days: plan.days.length
                }
              )}
            </TripMeta>
            <View style={{ height: 14 }} />
            <TripGlobe
              key={trip.id}
              trip={trip}
              agenda={agenda}
              now={now}
              index={current}
              choose={choose}
            />
            <PlanTitle>JETLAG.ALL_DAYS</PlanTitle>
          </TripSummary>
        }
        ListFooterComponent={
          <EndTripButton
            onPress={() => {
              select(undefined)
              dispatch(endTrip())
            }}>
            <EndTripText>{translate('JETLAG.END_TRIP')}</EndTripText>
          </EndTripButton>
        }
      />
    </Screen>
  )
}

export default JetlagScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const Empty = styled.View`
  padding: 8px 16px 32px;
  gap: 16px;
`

const PlanTitle = styled(TranslatedText)`
  margin-top: 22px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 19px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const EmptyTitle = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 20px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const EmptyBody = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  line-height: 21px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const TripSummary = styled.View`
  padding-bottom: 8px;
`

const TripDestination = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 22px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const TripMeta = styled.Text`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const DayRow = styled.View<{ $highlight: boolean }>`
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 14px;
  background-color: ${({ theme }) => theme.SECONDARY_BACKGROUND_COLOR};
  border: 1px solid
    ${({ $highlight, theme }) =>
      $highlight ? theme.accent : theme.BORDER_COLOR};
`

const DayColumn = styled.View`
  flex: 1;
`

const DayDate = styled.Text<{ $highlight: boolean }>`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  color: ${({ theme, $highlight }) =>
    $highlight ? theme.accent : theme.PRIMARY_TEXT_COLOR};
`

const DayHint = styled.Text`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const DayTimes = styled.View`
  align-items: flex-end;
`

const DayBedtime = styled.Text<{ $highlight: boolean }>`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  font-variant: tabular-nums;
  color: ${({ theme, $highlight }) =>
    $highlight ? theme.accent : theme.PRIMARY_TEXT_COLOR};
`

const DayWake = styled.Text`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 13px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const EndTripButton = styled.TouchableOpacity`
  padding: 14px;
  align-items: center;
`

const EndTripText = styled.Text`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 14px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
