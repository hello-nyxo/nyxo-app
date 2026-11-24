import { FlatList } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled, { useTheme } from 'styled-components/native'
import { format } from 'date-fns'
import translate, { localizedFormat } from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { usePro } from '@hooks/usePro'
import { endTrip } from '@reducers/trips'
import { buildShiftPlan, ShiftDay } from '@helpers/jetlag'
import { formatMinutes } from '@helpers/sleep/habitual'
import AmbientBackground from '@components/AmbientBackground'
import GradientButton from '@components/GradientButton'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'

const curve = { borderCurve: 'continuous' as const }

const JetlagScreen = () => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { requirePro } = usePro()
  const theme = useTheme()
  const trip = useAppSelector((state) => state.trips.activeTrip)
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)

  const plan = trip ? buildShiftPlan(trip, goalBedtime, goalWake) : undefined
  const today = format(new Date(), 'yyyy-MM-dd')

  const planTrip = () => {
    requirePro(() => router.push('/jetlag/new'))
  }

  const renderDay = ({ item, index }: { item: ShiftDay; index: number }) => {
    const isToday = item.date === today
    return (
      <Animated.View
        entering={FadeInDown.duration(360)
          .delay(Math.min(index, 8) * 50)
          .springify()}>
        <DayRow style={curve} $highlight={isToday}>
          <DayColumn>
            <DayDate $highlight={isToday}>
              {localizedFormat(new Date(`${item.date}T12:00:00`), 'ccc dd MMM')}
            </DayDate>
            <DayHint>
              {translate(
                item.lightHint === 'morning-light'
                  ? 'JETLAG.HINT_MORNING_LIGHT'
                  : 'JETLAG.HINT_EVENING_LIGHT'
              )}{' '}
              ·{' '}
              {translate('JETLAG.CAFFEINE_CUTOFF', {
                time: formatMinutes(item.caffeineCutoffMinutes)
              })}
            </DayHint>
          </DayColumn>
          <DayTimes>
            <DayBedtime $highlight={isToday}>
              {formatMinutes(item.bedtimeMinutes)}
            </DayBedtime>
            <DayWake>{formatMinutes(item.wakeMinutes)}</DayWake>
          </DayTimes>
          <DayIndex>{`${index + 1}/${plan?.days.length ?? 0}`}</DayIndex>
        </DayRow>
      </Animated.View>
    )
  }

  if (!trip || !plan || plan.days.length === 0) {
    return (
      <Screen>
        <Empty style={curve}>
          <EmptyIconWrap style={curve}>
            <SfIcon name="airplane.departure" size={26} tint={theme.accent} />
          </EmptyIconWrap>
          <EmptyTitle>JETLAG.EMPTY_TITLE</EmptyTitle>
          <EmptyBody>JETLAG.EMPTY_LONG</EmptyBody>
          <GradientButton
            title="JETLAG.PLAN_TRIP"
            icon="airplane.departure"
            onPress={planTrip}
            style={{ marginTop: 20, alignSelf: 'stretch' }}
          />
        </Empty>
      </Screen>
    )
  }

  return (
    <Screen>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={plan.days}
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
                  hours: Math.round(Math.abs(plan.deltaMinutes) / 60),
                  days: plan.days.length
                }
              )}
            </TripMeta>
          </TripSummary>
        }
        ListFooterComponent={
          <EndTripButton onPress={() => dispatch(endTrip())}>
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
  margin: 120px 16px 0px;
  padding: 26px 24px;
  border-radius: 20px;
  align-items: flex-start;
  border: 1px solid ${({ theme }) => theme.BORDER_COLOR};
  background-color: ${({ theme }) => theme.SECONDARY_BACKGROUND_COLOR};
`

const EmptyIconWrap = styled.View`
  width: 52px;
  height: 52px;
  border-radius: 16px;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
  background-color: ${({ theme }) => theme.accentSoft};
`

const EmptyTitle = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 20px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const EmptyBody = styled(TranslatedText)`
  margin-top: 8px;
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

const DayIndex = styled.Text`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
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
