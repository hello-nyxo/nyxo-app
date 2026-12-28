import { LockedFeature } from '@components/pro-offer'
import {
  initialWindowMetrics,
  useSafeAreaInsets
} from 'react-native-safe-area-context'
import { usePro } from '@hooks/usePro'
import { useMemo, useState } from 'react'
import { FlatList, Keyboard, ScrollView, Text, TextInput } from 'react-native'
import { useRouter } from 'expo-router'
import styled from 'styled-components/native'
import { addDays, format } from 'date-fns'
import * as Haptics from 'expo-haptics'
import translate, { localizedFormat } from '@config/i18n'
import { useAppDispatch } from '@hooks/redux'
import { startTrip } from '@reducers/trips'
import { getOffsetMinutes, Trip, zoneDelta } from '@helpers/jetlag'
import { DESTINATIONS, Destination } from '../../../../src/data/destinations'
import { flightFrom } from '@helpers/trip-agenda'
import { face, tripZones } from '@helpers/trip-clock'
import { airtime } from '@components/scenes/trip-globe'
import { ui } from '@components/tonight/evening-ui'
import ClockField from '@components/ClockField'
import TranslatedText from '@components/TranslatedText'

const curve = { borderCurve: 'continuous' as const }
const ARRIVAL_CHOICES = 21

const NewTripScreen = () => {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { isPro, loading } = usePro()
  const dispatch = useAppDispatch()
  const [query, setQuery] = useState('')
  const [destination, setDestination] = useState<Destination | undefined>()
  const [arrivalOffsetDays, setArrivalOffsetDays] = useState(3)
  const [landing, setLanding] = useState(14 * 60)
  const [departure, setDeparture] = useState<number>()
  const [daysBeforeShift, setDaysBeforeShift] = useState(2)

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return DESTINATIONS
    return DESTINATIONS.filter(
      (dest) =>
        dest.city.toLowerCase().includes(term) ||
        dest.country.toLowerCase().includes(term)
    )
  }, [query])

  const arrivalDates = useMemo(
    () =>
      Array.from({ length: ARRIVAL_CHOICES }, (_, index) =>
        addDays(new Date(), index)
      ),
    []
  )

  if (!isPro) return loading ? null : <LockedFeature context="trip" />

  const arrival = arrivalDates[arrivalOffsetDays]
  const homeOffsetMinutes = -arrival.getTimezoneOffset()
  const destOffsetMinutes = destination
    ? getOffsetMinutes(destination.timeZone, arrival)
    : homeOffsetMinutes
  const needsShift =
    Math.abs(zoneDelta(homeOffsetMinutes, destOffsetMinutes)) > 60
  const close = () => {
    if (router.canGoBack()) router.back()
    else router.replace('/jetlag')
  }
  const draft: Trip | undefined = destination && {
    id: `${destination.timeZone}-${format(arrival, 'yyyy-MM-dd')}`,
    destination: destination.city,
    timeZone: destination.timeZone,
    arrivalDate: format(arrival, 'yyyy-MM-dd'),
    daysBeforeShift,
    homeTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    homeOffsetMinutes,
    destOffsetMinutes,
    createdAt: ''
  }
  const flight = draft && flightFrom(draft, landing, departure)
  const takeoff =
    draft && flight && face(flight.departure, tripZones(draft).home)
  const create = () => {
    if (!draft || !flight || !needsShift) return
    const trip: Trip = {
      ...draft,
      id: `${draft.timeZone}-${Date.now()}`,
      createdAt: new Date().toISOString(),
      flight: {
        departure: new Date(flight.departure).toISOString(),
        landing: new Date(flight.landing).toISOString()
      }
    }
    dispatch(startTrip(trip))
    if (process.env.EXPO_OS === 'ios') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined
      )
    }
    close()
  }

  return (
    <Screen
      style={{
        paddingTop: insets.top || initialWindowMetrics?.insets.top,
        paddingBottom: insets.bottom || initialWindowMetrics?.insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right
      }}>
      <Navigation>
        <Heading>JETLAG.NEW_TRIP</Heading>
        <Cancel onPress={close} accessibilityRole="button">
          <CancelText>CANCEL</CancelText>
        </Cancel>
      </Navigation>
      <SectionLabel>JETLAG.DESTINATION</SectionLabel>
      {destination && takeoff && flight ? (
        <ScrollView style={{ flex: 1 }}>
          <DestinationRow
            style={curve}
            $selected
            accessibilityRole="button"
            onPress={() => setDestination(undefined)}>
            <DestinationCity $selected>{destination.city}</DestinationCity>
            <DestinationCountry $selected>
              {translate('JETLAG.CHANGE')}
            </DestinationCountry>
          </DestinationRow>
          <SectionLabel>JETLAG.ARRIVAL</SectionLabel>
          <ChipsRow horizontal showsHorizontalScrollIndicator={false}>
            {arrivalDates.map((date, index) => (
              <Chip
                key={date.toISOString()}
                $selected={index === arrivalOffsetDays}
                onPress={() => {
                  setArrivalOffsetDays(index)
                  setDaysBeforeShift((days) => Math.min(days, index))
                }}>
                <ChipText $selected={index === arrivalOffsetDays}>
                  {localizedFormat(date, 'ccc dd.MM')}
                </ChipText>
              </Chip>
            ))}
          </ChipsRow>

          <SectionLabel>JETLAG.FLIGHT</SectionLabel>
          <ClockField
            label={translate('JETLAG.TAKEOFF')}
            hint={
              translate('JETLAG.HOME_TIME') +
              ' · ' +
              localizedFormat(new Date(`${takeoff.date}T12:00:00`), 'ccc d MMM')
            }
            minutes={
              Number(takeoff.clock.slice(0, 2)) * 60 +
              Number(takeoff.clock.slice(3))
            }
            onChange={setDeparture}
          />
          <ClockField
            label={translate('JETLAG.LANDING')}
            hint={translate('JETLAG.LOCAL_TIME', { city: destination.city })}
            minutes={landing}
            onChange={setLanding}
          />
          <Text style={[ui.note, { marginHorizontal: 16, marginTop: 6 }]}>
            {translate(
              departure === undefined ? 'JETLAG.ESTIMATE' : 'JETLAG.AIRTIME',
              { time: airtime(flight) }
            )}
          </Text>

          <SectionLabel>JETLAG.PRESHIFT</SectionLabel>
          <ChipsRow horizontal showsHorizontalScrollIndicator={false}>
            {[0, 1, 2, 3].slice(0, arrivalOffsetDays + 1).map((days) => (
              <Chip
                key={days}
                $selected={days === daysBeforeShift}
                onPress={() => setDaysBeforeShift(days)}>
                <ChipText $selected={days === daysBeforeShift}>
                  {translate('JETLAG.PRESHIFT_DAYS', { days, count: days })}
                </ChipText>
              </Chip>
            ))}
          </ChipsRow>
        </ScrollView>
      ) : (
        <>
          <SearchInput
            style={curve}
            value={query}
            onChangeText={setQuery}
            placeholder={translate('JETLAG.SEARCH_PLACEHOLDER')}
            autoCorrect={false}
          />
          <DestinationList
            data={filtered}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => `${item.city}-${item.timeZone}`}
            renderItem={({ item }) => {
              const selected =
                destination?.city === item.city &&
                destination?.timeZone === item.timeZone
              return (
                <DestinationRow
                  style={curve}
                  $selected={selected}
                  onPress={() => {
                    Keyboard.dismiss()
                    setDestination(item)
                    setDeparture(undefined)
                  }}>
                  <DestinationCity $selected={selected}>
                    {item.city}
                  </DestinationCity>
                  <DestinationCountry $selected={selected}>
                    {item.country}
                  </DestinationCountry>
                </DestinationRow>
              )
            }}
          />
        </>
      )}

      <CreateButton style={curve} disabled={!needsShift} onPress={create}>
        <CreateButtonText>
          {!destination
            ? translate('JETLAG.PICK_DESTINATION')
            : needsShift
              ? translate('JETLAG.CREATE_PLAN_FOR', { city: destination.city })
              : translate('JETLAG.NO_SHIFT')}
        </CreateButtonText>
      </CreateButton>
    </Screen>
  )
}

export default NewTripScreen

const Navigation = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 0px 16px;
`
const Heading = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 24px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`
const Cancel = styled.TouchableOpacity`
  padding: 14px 0px 14px 12px;
`
const CancelText = styled(TranslatedText)`
  color: #c9bfff;
  font-size: 16px;
`
const Screen = styled.View`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const SectionLabel = styled(TranslatedText)`
  margin: 14px 16px 6px;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const SearchInput = styled(TextInput).attrs(({ theme }) => ({
  placeholderTextColor: theme.SECONDARY_TEXT_COLOR
}))`
  margin: 0px 16px;
  padding: 12px 16px;
  border-radius: 12px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
  background-color: ${({ theme }) => theme.SECONDARY_BACKGROUND_COLOR};
`

const DestinationList = styled(FlatList<Destination>)`
  flex: 1;
  overflow: hidden;
  margin-top: 6px;
`

const DestinationRow = styled.TouchableOpacity<{ $selected: boolean }>`
  flex-direction: row;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 2px 16px;
  padding: 12px 16px;
  border-radius: 12px;
  background-color: ${({ theme, $selected }) =>
    $selected ? theme.accent : theme.SECONDARY_BACKGROUND_COLOR};
`

const DestinationCity = styled.Text<{ $selected: boolean }>`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  color: ${({ theme, $selected }) =>
    $selected ? 'white' : theme.PRIMARY_TEXT_COLOR};
`

const DestinationCountry = styled.Text<{ $selected: boolean }>`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme, $selected }) =>
    $selected ? 'rgba(255,255,255,0.8)' : theme.SECONDARY_TEXT_COLOR};
`

const ChipsRow = styled.ScrollView`
  flex-grow: 0;
  flex-shrink: 0;
  height: 42px;
  padding: 0px 12px;
`

const Chip = styled.TouchableOpacity<{ $selected: boolean }>`
  margin: 0px 4px;
  padding: 10px 14px;
  border-radius: 999px;
  background-color: ${({ theme, $selected }) =>
    $selected ? theme.accent : theme.SECONDARY_BACKGROUND_COLOR};
`

const ChipText = styled.Text<{ $selected: boolean }>`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  color: ${({ theme, $selected }) =>
    $selected ? 'white' : theme.PRIMARY_TEXT_COLOR};
`

const CreateButton = styled.TouchableOpacity<{ disabled: boolean }>`
  margin: 16px;
  padding: 16px;
  border-radius: 13px;
  align-items: center;
  opacity: ${({ disabled }) => (disabled ? 0.5 : 1)};
  background-color: ${({ theme }) => theme.accent};
`

const CreateButtonText = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 16px;
  color: white;
`
