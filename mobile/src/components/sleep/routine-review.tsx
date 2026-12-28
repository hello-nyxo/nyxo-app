import { useRouter } from 'expo-router'
import { words } from '@components/tonight/evening-ui'
import { Alert, Text, TouchableOpacity, View } from 'react-native'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { useEvening } from '@hooks/useEvening'
import { routineReview } from '@helpers/routine'
import { clearRoutine } from '@reducers/routine'
import translate, { localizedFormat } from '@config/i18n'
import { fonts, palette } from '@styles/themes'
import SfIcon from '@components/SfIcon'

const muted = { fontFamily: fonts.medium, fontSize: 13, color: '#c3bddc' }
export function RoutineReview({ range }: { range: number }) {
  const router = useRouter()
  const hasExtras = useAppSelector(
    (s) => !!s.evenings.experiment || Object.keys(s.evenings.checks).length > 0
  )
  const { evening } = useEvening()
  const dispatch = useAppDispatch()
  const completed = useAppSelector((state) => state.routine.completed)
  const { days, total, recent, prior } = routineReview(
    completed,
    evening,
    range
  )
  const confirmClear = () =>
    Alert.alert(translate('RITUAL.clear'), translate('RITUAL.clearMessage'), [
      { text: translate('CANCEL'), style: 'cancel' },
      {
        text: translate('RITUAL.clearConfirm'),
        style: 'destructive',
        onPress: () => dispatch(clearRoutine())
      }
    ])
  return (
    <View
      style={{
        backgroundColor: palette.surface,
        borderRadius: 22,
        borderCurve: 'continuous',
        padding: 18,
        gap: 12
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text
          style={{
            flex: 1,
            fontSize: 17,
            fontFamily: fonts.bold,
            color: palette.text
          }}>
          {translate('RITUAL.review')}
        </Text>
        {(hasExtras || Object.keys(completed).length > 0) && (
          <TouchableOpacity
            onPress={confirmClear}
            accessibilityLabel={translate('RITUAL.clear')}
            accessibilityRole="button"
            hitSlop={12}>
            <SfIcon name="trash" size={17} tint="#aba3c8" />
          </TouchableOpacity>
        )}
      </View>
      <Text style={{ color: '#cec4ff', fontFamily: fonts.bold, fontSize: 24 }}>
        {translate('RITUAL.stat', { total, range })}
      </Text>
      <View style={{ gap: 7 }}>
        {Array.from({ length: Math.ceil(range / 7) }, (_, row) => (
          <View key={row} style={{ flexDirection: 'row', gap: 6 }}>
            {days.slice(row * 7, row * 7 + 7).map((d) => (
              <View
                key={d.key}
                accessible
                accessibilityLabel={
                  localizedFormat(d.date, 'd MMMM') +
                  ', ' +
                  translate('RITUAL.' + (d.routine ?? 'empty'))
                }
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  alignItems: 'center',
                  borderRadius: 13,
                  backgroundColor: d.routine ? '#beafff' : '#2b2445',
                  gap: 3
                }}>
                <Text
                  style={{
                    ...muted,
                    color: d.routine ? '#1e163b' : '#cbc5e1'
                  }}>
                  {localizedFormat(d.date, 'd')}
                </Text>
                {range === 7 &&
                  (d.routine ? (
                    <SfIcon name="checkmark" size={13} tint="#1e163b" />
                  ) : (
                    <Text style={{ ...muted, lineHeight: 13 }}>
                      {localizedFormat(d.date, 'ccccc')}
                    </Text>
                  ))}
              </View>
            ))}
            {row === Math.floor(range / 7) &&
              range % 7 !== 0 &&
              Array.from({ length: 7 - (range % 7) }, (_, i) => (
                <View key={'gap' + i} style={{ flex: 1 }} />
              ))}
          </View>
        ))}
      </View>
      <Text style={{ ...muted, lineHeight: 19 }}>
        {prior !== undefined
          ? translate('RITUAL.compare', { recent, prior })
          : translate(total ? 'RITUAL.recorded' : 'RITUAL.start')}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => router.push('/review')}
        style={{ paddingVertical: 6 }}>
        <Text style={{ ...muted, color: '#d0c0ff' }}>{words('review')} →</Text>
      </TouchableOpacity>
    </View>
  )
}
