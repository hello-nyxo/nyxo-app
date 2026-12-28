import DateTimePicker from '@react-native-community/datetimepicker'
import GradientButton from '@components/GradientButton'
import { RoutineReview } from '@components/sleep/routine-review'
import translate from '@config/i18n'
import { RECENT_DAYS } from '@helpers/access'
import { useCallback, useMemo, useState } from 'react'
import { RefreshControl, ScrollView } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import { format, parseISO, subDays } from 'date-fns'
import AmbientBackground from '@components/AmbientBackground'
import { MorningPanel } from '@components/sleep/morning'
import ConsistencySummary from '@components/sleep/ConsistencySummary'
import SleepTrendChart from '@components/sleep/SleepTrendChart'
import {
  computeConsistencyStats,
  groupIntoSleepNights
} from '@helpers/sleep/consistency'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { useHealthKit } from '@hooks/useHealthKit'
import { setSelectedDay } from '@reducers/calendar'

const RANGES = [7, 14, 30] as const

const SleepScreen = () => {
  const router = useRouter()
  const { recap } = useLocalSearchParams<{ recap?: string }>()
  const dispatch = useAppDispatch()
  const rawNights = useAppSelector((state) => state.nights)
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)
  const { sync, syncing, enabled } = useHealthKit()
  const [refreshing, setRefreshing] = useState(false)
  const [rangeDays, setRangeDays] = useState<number>(RECENT_DAYS)
  const [showPicker, setShowPicker] = useState(false)
  const [selected, setSelected] = useState(() =>
    subDays(new Date(), RECENT_DAYS)
  )

  const sleepNights = useMemo(
    () => groupIntoSleepNights(rawNights),
    [rawNights]
  )
  const stats = useMemo(
    () => computeConsistencyStats(sleepNights, rangeDays),
    [sleepNights, rangeDays]
  )

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    if (enabled) await sync()
    setRefreshing(false)
  }, [enabled, sync])

  const selectRange = (days: number) => {
    if (process.env.EXPO_OS === 'ios') {
      Haptics.selectionAsync().catch(() => undefined)
    }
    setRangeDays(days)
  }

  const openNight = (date: string) => {
    dispatch(setSelectedDay(parseISO(date).toISOString()))
    router.push({ pathname: '/night/[date]', params: { date } })
  }

  return (
    <Screen>
      <ScrollView
        key={recap}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || syncing}
            onRefresh={onRefresh}
          />
        }>
        <MorningPanel />
        <RangeRow>
          {RANGES.map((days) => (
            <RangeChip
              key={days}
              style={{ borderCurve: 'continuous' }}
              $selected={rangeDays === days}
              onPress={() => selectRange(days)}>
              <RangeChipText $selected={rangeDays === days}>
                {translate('RITUAL.period', { count: days })}
              </RangeChipText>
            </RangeChip>
          ))}
        </RangeRow>
        <RoutineReview range={rangeDays} />
        <GradientButton
          title="HISTORY.CHOOSE"
          variant="ghost"
          icon="calendar"
          onPress={() => setShowPicker((value) => !value)}
        />
        {showPicker && (
          <>
            <DateTimePicker
              value={selected}
              maximumDate={new Date()}
              mode="date"
              display="spinner"
              themeVariant="dark"
              onValueChange={(_, date) => {
                if (date) setSelected(date)
              }}
            />
            <GradientButton
              title="HISTORY.OPEN"
              onPress={() => openNight(format(selected, 'yyyy-MM-dd'))}
            />
          </>
        )}

        {enabled && (
          <>
            <Animated.View entering={FadeInDown.duration(420).springify()}>
              <ConsistencySummary stats={stats} />
            </Animated.View>

            <Animated.View
              entering={FadeInDown.duration(420).delay(70).springify()}>
              <SleepTrendChart
                nights={sleepNights}
                rangeDays={rangeDays}
                goalBedtimeMinutes={goalBedtime}
                goalWakeMinutes={goalWake}
                onSelectNight={openNight}
              />
            </Animated.View>
          </>
        )}
      </ScrollView>
    </Screen>
  )
}

export default SleepScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const RangeRow = styled.View`
  flex-direction: row;
  gap: 8px;
`

const RangeChip = styled.TouchableOpacity<{ $selected: boolean }>`
  flex: 1;
  align-items: center;
  padding: 10px 4px;
  border-radius: 999px;
  border: 1px solid
    ${({ theme, $selected }) => ($selected ? theme.accent : theme.BORDER_COLOR)};
  background-color: ${({ theme, $selected }) =>
    $selected ? theme.accent : theme.accentSoft};
`

const RangeChipText = styled.Text<{ $selected: boolean }>`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  font-variant: tabular-nums;
  color: ${({ $selected }) => ($selected ? '#FFFFFF' : '#C9BFFF')};
`
