import { experimentDay } from '@helpers/evening'
import { setExperiment } from '@reducers/evenings'
import { words } from './evening-ui'
import { useState } from 'react'
import { Alert, Text, TouchableOpacity, View } from 'react-native'
import { format } from 'date-fns'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import translate from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { chooseRoutine, routines, toggleRoutine } from '@reducers/routine'
import { fonts, palette } from '@styles/themes'
import SfIcon from '@components/SfIcon'

const icons = {
  read: 'book',
  phone: 'iphone.slash',
  lights: 'lamp.desk',
  list: 'list.bullet'
}
const label = { color: '#c7bfff', fontFamily: fonts.medium, fontSize: 14 }
const body = { color: palette.text, fontFamily: fonts.medium, fontSize: 16 }
const row = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 12,
  minHeight: 46
}

export function RoutineCard({ evening }: { evening: Date }) {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const [choosing, setChoosing] = useState(false)
  const { choice, completed } = useAppSelector((s) => s.routine)
  const experiment = useAppSelector((s) => s.evenings.experiment)
  const date = format(evening, 'yyyy-MM-dd')
  const done = completed[date]
  const active = done || choice

  return (
    <View
      style={{
        backgroundColor: palette.surface,
        borderRadius: 23,
        borderCurve: 'continuous',
        paddingHorizontal: 18,
        paddingVertical: 8
      }}>
      <View style={{ ...row, justifyContent: 'space-between' }}>
        <Text style={{ ...body, fontFamily: fonts.bold, flex: 1 }}>
          {translate('RITUAL.title')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          hitSlop={8}
          onPress={() =>
            done ? router.push('/sleep') : setChoosing(!choosing)
          }>
          <Text style={label}>
            {translate(
              done ? 'RITUAL.review' : choosing ? 'CANCEL' : 'RITUAL.choose'
            )}
          </Text>
        </TouchableOpacity>
      </View>
      {choosing ? (
        routines.map((item) => (
          <TouchableOpacity
            key={item}
            accessibilityRole="radio"
            accessibilityState={{ checked: choice === item }}
            style={row}
            onPress={() => {
              const select = () => {
                if (
                  experiment &&
                  experimentDay(experiment, evening) &&
                  item !== experiment.habit
                )
                  dispatch(setExperiment(undefined))
                dispatch(chooseRoutine(item))
                setChoosing(false)
              }
              if (
                experiment &&
                experimentDay(experiment, evening) &&
                item !== experiment.habit
              ) {
                Alert.alert(words('switch'), words('switchNote'), [
                  { text: translate('CANCEL'), style: 'cancel' },
                  { text: words('stop'), onPress: select }
                ])
              } else select()
            }}>
            <SfIcon name={icons[item]} size={18} tint="#b6aeff" />
            <Text style={{ ...body, flex: 1 }}>
              {translate('RITUAL.' + item)}
            </Text>
            {choice === item && (
              <SfIcon name="checkmark" size={16} tint={palette.success} />
            )}
          </TouchableOpacity>
        ))
      ) : (
        <TouchableOpacity
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!done }}
          accessibilityLabel={translate('RITUAL.' + active)}
          accessibilityHint={translate(done ? 'RITUAL.undo' : 'RITUAL.mark')}
          style={{ ...row, paddingTop: 6, paddingBottom: 13 }}
          onPress={() => {
            dispatch(toggleRoutine(date))
            if (process.env.EXPO_OS === 'ios')
              void Haptics.selectionAsync().catch(() => undefined)
          }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 15,
              backgroundColor: palette.violetSoft,
              alignItems: 'center',
              justifyContent: 'center'
            }}>
            <SfIcon name={icons[active]} size={21} tint="#c9bfff" />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={body}>{translate('RITUAL.' + active)}</Text>
            <Text
              style={{
                ...label,
                fontSize: 12,
                color: done ? palette.success : '#b8b2cd'
              }}>
              {translate(done ? 'RITUAL.undo' : 'RITUAL.mark')}
            </Text>
          </View>
          <SfIcon
            name={done ? 'checkmark.circle.fill' : 'circle'}
            tint={done ? palette.success : '#ada5cb'}
            size={29}
          />
        </TouchableOpacity>
      )}
    </View>
  )
}
