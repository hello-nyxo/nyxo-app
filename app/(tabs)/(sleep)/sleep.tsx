import { useCallback, useMemo, useState } from 'react'
import { RefreshControl, ScrollView } from 'react-native'
import { useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import { parseISO } from 'date-fns'
import AmbientBackground from '@components/AmbientBackground'
import ConnectHealthKitCard from '@components/sleep/ConnectHealthKitCard'
import ConsistencySummary from '@components/sleep/ConsistencySummary'
import SleepTrendChart from '@components/sleep/SleepTrendChart'
import {
  computeConsistencyStats,
  groupIntoSleepNights
} from '@helpers/sleep/consistency'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { useHealthKit } from '@hooks/useHealthKit'
import { usePro } from '@hooks/usePro'
import { setSelectedDay } from '@reducers/calendar'

const RANGES = [7, 14, 30] as const

const SleepScreen = () => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { requirePro } = usePro()
  const rawNights = useAppSelector((state) => state.nights)
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)
  const { sync, syncing } = useHealthKit()
  const [refreshing, setRefreshing] = useState(false)
  const [rangeDays, setRangeDays] = useState<number>(7)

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
    await sync()
    setRefreshing(false)
  }, [sync])

  const selectRange = (days: number) => {
    if (process.env.EXPO_OS === 'ios') {
      Haptics.selectionAsync().catch(() => undefined)
    }
    if (days > 7) {
      requirePro(() => setRangeDays(days))
    } else {
      setRangeDays(days)
    }
  }

  const openNight = (date: string) => {
    dispatch(setSelectedDay(parseISO(date).toISOString()))
    router.push({ pathname: '/night/[date]', params: { date } })
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || syncing}
            onRefresh={onRefresh}
          />
        }>
        <ConnectHealthKitCard />

        <RangeRow>
          {RANGES.map((days) => (
            <RangeChip
              key={days}
              style={{ borderCurve: 'continuous' }}
              $selected={rangeDays === days}
              onPress={() => selectRange(days)}>
              <RangeChipText $selected={rangeDays === days}>
                {days} d
              </RangeChipText>
            </RangeChip>
          ))}
        </RangeRow>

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
  padding: 8px 16px;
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
