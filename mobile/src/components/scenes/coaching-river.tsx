import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useEvening } from '@hooks/useEvening'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { toggleRoutine } from '@reducers/routine'
import { routineReview } from '@helpers/routine'
import translate, { localizedFormat } from '@config/i18n'
import { ui } from '@components/tonight/evening-ui'
import { InteractiveScene } from './interactive-scene'

const river = { kind: 'routine' } as const
const t = (key: string) => translate('RITUAL.' + key)

export function CoachingRiver() {
  const { evening } = useEvening()
  const { completed, choice } = useAppSelector((s) => s.routine)
  const dispatch = useAppDispatch()
  const { days, total } = routineReview(completed, evening, 7)
  const [picked, setPicked] = useState<string>()
  const i = days.findIndex((d) => d.key === picked)
  const index = i < 0 ? 6 : i
  const day = days[index]
  const select = (index: number) =>
    setPicked(index === 6 ? undefined : days[index].key)
  const lights = days.reduce(
    (mask, d, j) => (d.routine ? mask | (1 << j) : mask),
    0
  )
  return (
    <View style={ui.tile}>
      <View
        style={[
          ui.line,
          { justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }
        ]}>
        <Text style={ui.title}>{translate('SCENES.week')}</Text>
        <Text style={ui.accent}>
          {translate('RITUAL.stat', { total, range: 7 })}
        </Text>
      </View>
      <InteractiveScene
        illustration={river}
        position={index / 6}
        select={(p) => select(Math.round(6 * p))}
        lights={lights}
        height={204}
      />
      <Text style={ui.note}>{translate('SCENES.lights')}</Text>
      <View style={{ flexDirection: 'row' }}>
        {days.map((d, j) => (
          <Pressable
            key={d.key}
            testID={'river-day-' + j}
            accessibilityRole="button"
            accessibilityLabel={
              localizedFormat(d.date, 'cccc d MMM') +
              ', ' +
              t(d.routine ?? 'empty')
            }
            accessibilityState={{ selected: j === index }}
            onPress={() => select(j)}
            style={{
              flex: 1,
              borderRadius: 17,
              backgroundColor: j === index ? '#3e335e' : 'transparent',
              alignItems: 'center',
              paddingVertical: 6,
              gap: 5
            }}>
            <Text style={ui.note}>{localizedFormat(d.date, 'EEEEE')}</Text>
            <Text style={ui.body}>{d.date.getDate()}</Text>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: d.routine ? '#ffcb75' : '#685e84'
              }}
            />
          </Pressable>
        ))}
      </View>
      {index === 6 ? (
        <Pressable
          testID="river-check"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!day.routine }}
          onPress={() => dispatch(toggleRoutine(day.key))}
          style={[
            ui.line,
            {
              minHeight: 54,
              backgroundColor: '#292044',
              padding: 12,
              borderRadius: 15
            }
          ]}>
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              borderColor: '#d1c6ff',
              borderWidth: 1.5,
              alignItems: 'center',
              justifyContent: 'center'
            }}>
            {day.routine && (
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: '#ffcb75'
                }}
              />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={ui.body}>{t(day.routine ?? choice)}</Text>
            <Text style={ui.note}>{t(day.routine ? 'undo' : 'mark')}</Text>
          </View>
        </Pressable>
      ) : (
        <View style={{ minHeight: 54, justifyContent: 'center', gap: 3 }}>
          <Text style={ui.note}>{localizedFormat(day.date, 'cccc d MMM')}</Text>
          <Text style={ui.body}>{t(day.routine ?? 'empty')}</Text>
        </View>
      )}
    </View>
  )
}
