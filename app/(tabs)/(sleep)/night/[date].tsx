import { nightAge } from '@helpers/access'
import { RecapDetails } from '@components/sleep/morning'
import type { Recap } from '@helpers/sleep/recap'
import { readHealth } from '../../../../src/services/healthkit'
import TranslatedText from '@components/TranslatedText'
import { useEffect, useState } from 'react'
import { ScrollView } from 'react-native'
import { Redirect, Stack, useLocalSearchParams } from 'expo-router'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import { addDays, parseISO, subDays } from 'date-fns'
import { localizedFormat } from '@config/i18n'
import AmbientBackground from '@components/AmbientBackground'
import Clock from '@components/Clock'
import InsightsCard from '@components/sleep/InsightsCard'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { setHistoricalNight, setSelectedDay } from '@reducers/calendar'

/**
 * One night in detail: the 24-hour clock and the stat grid for the date
 * tapped in the trend chart. Drives the same selected-day state the
 * night components already read.
 */
const NightScreen = () => {
  const dispatch = useAppDispatch()
  const { date } = useLocalSearchParams<{ date: string }>()

  const enabled = useAppSelector((state) => state.settings.healthKitEnabled)
  const { recaps, updated } = useAppSelector((s) => s.health)
  const expanded = useAppSelector((s) => !!s.settings.recapRequested)
  const [historical, setHistorical] = useState<Recap>()
  const [error, setError] = useState(false)
  const recent = recaps.find((n) => n.date === date)
  const night = recent ?? (historical?.date === date ? historical : undefined)
  const [ready, setReady] = useState('')
  const age = nightAge(date)

  useEffect(() => {
    if (age === 'invalid') return
    const day = parseISO(date)
    const iso = day.toISOString()
    dispatch(setSelectedDay(iso))
    setError(false)
    setHistorical(undefined)
    if (age === 'recent' || recent || !enabled) {
      setReady(date)
      return
    }
    let ignore = false
    setReady('')
    // Fetch only this window. The calendar slice is never persisted.
    readHealth(subDays(day, 1), addDays(day, 1), expanded)
      .then(({ nights, recaps: result }) => {
        if (!ignore) setHistorical(result.find((n) => n.date === date))
        if (ignore) return
        dispatch(setHistoricalNight({ date: iso, nights }))
        setReady(date)
      })
      .catch(() => {
        if (!ignore) {
          setError(true)
          setReady(date)
        }
      })
    return () => {
      ignore = true
    }
  }, [age, date, dispatch, enabled, expanded, recent, updated])

  if (age === 'invalid') return <Redirect href="/sleep" />
  if (ready !== date) return <Screen />
  const title = localizedFormat(parseISO(date), 'cccc dd MMM yyyy')

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        {error && <HistoryHelp>MORNING.failed</HistoryHelp>}
        {enabled && night && <RecapDetails night={night} rows={recaps} />}
        {!enabled && <HistoryHelp>HISTORY.CONNECT</HistoryHelp>}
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

const HistoryHelp = styled(TranslatedText)`
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
  font-size: 15px;
`
