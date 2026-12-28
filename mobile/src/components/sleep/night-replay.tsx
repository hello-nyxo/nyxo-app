import { useState } from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions
} from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useReducedMotion } from 'react-native-reanimated'
import { parseISO } from 'date-fns'
import translate, { localizedFormat } from '@config/i18n'
import type { Recap } from '@helpers/sleep/recap'
import { readingAt, stageColors, timeAt } from '@helpers/sleep/replay'
import { InteractiveScene } from '@components/scenes/interactive-scene'
import { SeekBar } from '@components/scenes/seek-bar'
import { clock, span, ui } from '@components/tonight/evening-ui'
import { palette } from '@styles/themes'
import { useAppSelector } from '@hooks/redux'

const art = { kind: 'replay' } as const
const stamp = (time: number) => clock(new Date(time))
const t = (key: string) => translate('SCENES.' + key)

export function NightReplay({
  night,
  initial,
  close
}: {
  night: Recap
  initial?: number
  close: (time: number) => void
}) {
  const example = useAppSelector(
    (s) => s.health.example && !s.settings.healthKitEnabled
  )
  const { height, width } = useWindowDimensions()
  const reduced = useReducedMotion()
  const { start, end, segments } = night
  const [picked, seek] = useState(initial ?? timeAt(night, 0.65))
  const time = Math.max(start, Math.min(end - 1, picked))
  const position = (time - start) / (end - start)
  const { segment, pulse } = readingAt(night, time)
  const stage = translate('MORNING.' + (segment?.stage ?? 'gap'))
  const rate = pulse ? Math.round(pulse.value) + ' bpm' : '—'
  const awake = segments.filter((s) => s.stage === 'awake')
  const select = (p: number) => seek(timeAt(night, p))
  const done = () => close(time)
  return (
    <Modal
      presentationStyle="pageSheet"
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={done}>
      <GestureHandlerRootView
        style={{ flex: 1, backgroundColor: palette.surface }}>
        <View
          style={[
            ui.line,
            {
              paddingHorizontal: 21,
              paddingTop: 10,
              justifyContent: 'space-between'
            }
          ]}>
          <Text style={[ui.note, { flexShrink: 1 }]}>
            {localizedFormat(parseISO(night.date), 'ccc d MMM')}
            {example ? ' · ' + translate('MORNING.example') : ''}
          </Text>
          <Pressable
            testID="close-replay"
            accessibilityRole="button"
            onPress={done}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={ui.link}>{t('done')}</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 22,
            paddingBottom: 54,
            gap: 12
          }}>
          <InteractiveScene
            illustration={art}
            height={Math.round(Math.min(width * 0.65, height * 0.315, 330))}
            position={position}
            stage={segment?.stage}
            select={select}
          />
          <View style={{ gap: 4 }}>
            <Text style={[ui.title, { fontSize: 28 }]}>{t('replay')}</Text>
            <Text style={ui.note}>{t('scrub')}</Text>
            {segments.some((s) => s.stage === 'rem') && (
              <Text style={ui.note}>{t('signs')}</Text>
            )}
          </View>
          <View
            style={[
              ui.line,
              { flexWrap: 'wrap', justifyContent: 'space-between' }
            ]}>
            <Text
              testID="replay-time"
              style={[
                ui.title,
                { fontSize: 26, fontVariant: ['tabular-nums'] }
              ]}>
              {stamp(time)}
            </Text>
            <View style={ui.line}>
              <Text
                style={[
                  ui.body,
                  {
                    color: segment
                      ? stageColors[segment.stage]
                      : palette.textSecondary
                  }
                ]}>
                {stage}
              </Text>
              <Text
                style={[
                  ui.body,
                  { fontVariant: ['tabular-nums'], color: '#ffbbcc' }
                ]}>
                {rate}
              </Text>
            </View>
          </View>
          <View>
            <SeekBar
              testID="replay-timeline"
              label={t('replay')}
              value={[stamp(time), stage, rate].join(', ')}
              position={position}
              select={select}
              adjust={(d) =>
                seek(Math.min(end - 1, Math.max(start, time + d * 60000)))
              }>
              {segments.map((s) => (
                <View
                  key={s.start}
                  style={{
                    position: 'absolute',
                    height: 16,
                    left: `${(100 * (s.start - start)) / (end - start)}%`,
                    width: `${(100 * (s.end - s.start)) / (end - start)}%`,
                    minWidth: 1,
                    backgroundColor: stageColors[s.stage],
                    borderRightWidth: 0.5,
                    borderRightColor: palette.surface
                  }}
                />
              ))}
            </SeekBar>
            <View style={[ui.line, { justifyContent: 'space-between' }]}>
              <Text style={ui.note}>{stamp(start)}</Text>
              <Text style={ui.note}>{stamp(end)}</Text>
            </View>
          </View>
          <Text style={ui.body}>
            {segment
              ? stamp(segment.start) +
                ' – ' +
                stamp(segment.end) +
                '  ·  ' +
                (segment.end - segment.start < 60000
                  ? '<1 min'
                  : span(Math.round((segment.end - segment.start) / 60000)))
              : t('gap')}
          </Text>
          {awake.length > 0 && (
            <View style={[ui.line, { flexWrap: 'wrap', gap: 8 }]}>
              <Text style={ui.note}>{translate('MORNING.awake')}</Text>
              {awake.map((s) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: segment === s }}
                  key={s.start}
                  testID={'awake-' + s.start}
                  onPress={() => seek(s.start)}
                  style={{
                    backgroundColor: segment === s ? '#ffcdab' : '#38283f',
                    minHeight: 44,
                    justifyContent: 'center',
                    paddingHorizontal: 12,
                    borderRadius: 14
                  }}>
                  <Text
                    style={[
                      ui.accent,
                      { color: segment === s ? '#251530' : '#ffd4ae' }
                    ]}>
                    {stamp(s.start)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <Text style={ui.note}>
            {pulse
              ? translate('SCENES.pulse', { time: stamp(pulse.time) })
              : t('noPulse')}
          </Text>
        </ScrollView>
      </GestureHandlerRootView>
    </Modal>
  )
}
