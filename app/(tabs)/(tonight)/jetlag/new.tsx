import { useMemo, useState } from 'react'
import { FlatList, TextInput } from 'react-native'
import { useRouter } from 'expo-router'
import styled from 'styled-components/native'
import { addDays, format } from 'date-fns'
import * as Haptics from 'expo-haptics'
import translate, { localizedFormat } from '@config/i18n'
import { useAppDispatch } from '@hooks/redux'
import { startTrip } from '@reducers/trips'
import { getOffsetMinutes, Trip } from '@helpers/jetlag'
import { DESTINATIONS, Destination } from '../../../../src/data/destinations'
import TranslatedText from '@components/TranslatedText'

const curve = { borderCurve: 'continuous' as const }
const ARRIVAL_CHOICES = 21

const NewTripScreen = () => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const [query, setQuery] = useState('')
  const [destination, setDestination] = useState<Destination | undefined>()
  const [arrivalOffsetDays, setArrivalOffsetDays] = useState(3)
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

  const create = () => {
    if (!destination) return
    const arrival = arrivalDates[arrivalOffsetDays]
    const trip: Trip = {
      id: `${destination.timeZone}-${Date.now()}`,
      destination: destination.city,
      timeZone: destination.timeZone,
      arrivalDate: format(arrival, 'yyyy-MM-dd'),
      daysBeforeShift,
      homeOffsetMinutes: -new Date().getTimezoneOffset(),
      destOffsetMinutes: getOffsetMinutes(destination.timeZone, arrival),
      createdAt: new Date().toISOString()
    }
    dispatch(startTrip(trip))
    if (process.env.EXPO_OS === 'ios') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined
      )
    }
    router.back()
  }

  return (
    <Screen>
      <SectionLabel>JETLAG.DESTINATION</SectionLabel>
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
              onPress={() => setDestination(item)}>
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

      <SectionLabel>JETLAG.ARRIVAL</SectionLabel>
      <ChipsRow horizontal showsHorizontalScrollIndicator={false}>
        {arrivalDates.map((date, index) => (
          <Chip
            key={date.toISOString()}
            $selected={index === arrivalOffsetDays}
            onPress={() => setArrivalOffsetDays(index)}>
            <ChipText $selected={index === arrivalOffsetDays}>
              {localizedFormat(date, 'ccc dd.MM')}
            </ChipText>
          </Chip>
        ))}
      </ChipsRow>

      <SectionLabel>JETLAG.PRESHIFT</SectionLabel>
      <ChipsRow horizontal showsHorizontalScrollIndicator={false}>
        {[0, 1, 2, 3].map((days) => (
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

      <CreateButton style={curve} disabled={!destination} onPress={create}>
        <CreateButtonText>
          {destination
            ? translate('JETLAG.CREATE_PLAN_FOR', { city: destination.city })
            : translate('JETLAG.PICK_DESTINATION')}
        </CreateButtonText>
      </CreateButton>
    </Screen>
  )
}

export default NewTripScreen

const Screen = styled.View`
  flex: 1;
  padding-top: 8px;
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
