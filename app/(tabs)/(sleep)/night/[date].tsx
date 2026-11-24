import { useEffect } from 'react'
import { ScrollView } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import { parseISO } from 'date-fns'
import { localizedFormat } from '@config/i18n'
import AmbientBackground from '@components/AmbientBackground'
import Clock from '@components/Clock'
import InsightsCard from '@components/sleep/InsightsCard'
import { useAppDispatch } from '@hooks/redux'
import { setSelectedDay } from '@reducers/calendar'

/**
 * One night in detail: the 24-hour clock and the stat grid for the date
 * tapped in the trend chart. Drives the same selected-day state the
 * night components already read.
 */
const NightScreen = () => {
  const dispatch = useAppDispatch()
  const { date } = useLocalSearchParams<{ date: string }>()

  useEffect(() => {
    if (date) {
      dispatch(setSelectedDay(parseISO(date).toISOString()))
    }
  }, [date, dispatch])

  const title = date ? localizedFormat(parseISO(date), 'cccc dd MMM') : ''

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        <Animated.View entering={FadeInDown.duration(420).springify()}>
          <Clock />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.duration(420).delay(70).springify()}>
          <InsightsCard />
        </Animated.View>
      </ScrollView>
    </Screen>
  )
}

export default NightScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`
