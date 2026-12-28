import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewProps
} from 'react-native'
import {
  requireNativeViewManager,
  requireOptionalNativeModule
} from 'expo-modules-core'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedReaction,
  useSharedValue,
  useReducedMotion,
  withSpring,
  withTiming
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import translate, { localizedFormat } from '@config/i18n'
import { daylight, momentOf, placeFor } from '@helpers/daylight'
import { homeZone } from '@helpers/trip-clock'
import { usePlace } from '@hooks/usePlace'
import SkyFallback from './sky-fallback'
import { ui } from './evening-ui'

type SceneProps = ViewProps & { turn?: number; light?: number[] }
const Sky =
  process.env.EXPO_OS === 'ios' &&
  requireOptionalNativeModule<{ ready(): boolean }>('NyxoSky')?.ready()
    ? Animated.createAnimatedComponent(
        requireNativeViewManager<SceneProps>('NyxoSky')
      )
    : null

const hour = 3600000
const step = 10 * 60000

// Sky above the content: behind the status bar and title, and past them when
// the page is pulled down.
const above = 300
// Matches the page's horizontal padding.
const gutter = 16

/** The room a page leaves below its text for the mountains and the lake. */
export const useShore = () => useWindowDimensions().width * 0.35

/**
 * A backdrop for the first block of a page, from edge to edge.
 *
 * The lake as it looks outside right now, from the sun's height where the
 * phone is, or over its time zone when location is off. Dragging previews other hours and always returns to the
 * present. It never changes a bedtime, a notification or a Health record.
 */
export default function NightSky({
  now,
  chip = 0
}: {
  now: Date
  /** How far below the top of the block the previewed time appears. */
  chip?: number
}) {
  const reduced = useReducedMotion()
  const place = usePlace()
  const [lat, lon] = useMemo(
    () => placeFor(place ?? homeZone(), now),
    [place, now]
  )
  const base = +now
  const time = useSharedValue(base)
  const offset = useSharedValue(0)
  const from = useSharedValue(0)
  const [preview, setPreview] = useState<number>()
  useEffect(() => {
    time.set(base)
  }, [base, time])

  const props = useAnimatedProps(() => ({
    turn: reduced ? 0 : 0.8 * Math.sin((offset.get() * Math.PI) / 12),
    light: daylight(time.get() + offset.get() * hour, lat, lon)
  }))
  const show = useCallback(
    (at: number | null) => setPreview(at ?? undefined),
    []
  )
  useAnimatedReaction(
    () =>
      Math.abs(offset.get()) < 0.09
        ? null
        : Math.round((time.get() + offset.get() * hour) / step) * step,
    (at, before) => {
      if (before !== undefined && at !== before) scheduleOnRN(show, at)
    }
  )

  // One tap runs through the next 24 hours. With Reduce Motion it moves on
  // three hours instead, and the eighth tap is the present again.
  const play = useCallback(() => {
    'worklet'
    if (reduced) {
      offset.set((Math.round(offset.get() / 3) * 3 + 3) % 24)
      return
    }
    if (offset.get() !== 0) {
      offset.set(withTiming(0, { duration: 500 }))
      return
    }
    offset.set(
      withTiming(
        24,
        { duration: 9000, easing: Easing.inOut(Easing.quad) },
        (finished) => {
          if (finished) offset.set(0)
        }
      )
    )
  }, [offset, reduced])

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .activeOffsetX([-9, 9])
      .failOffsetY([-9, 9])
      .onStart(() => {
        cancelAnimation(offset)
        from.set(offset.get())
      })
      .onUpdate((e) => {
        offset.set(
          Math.min(24, Math.max(-24, from.get() + e.translationX / 14))
        )
      })
      .onFinalize((_, success) => {
        if (!success) return
        offset.set(
          reduced ? 0 : withSpring(0, { duration: 900, dampingRatio: 1 })
        )
      })
    const tap = Gesture.Tap()
      .maxDistance(9)
      .onEnd((_, success) => {
        if (success) play()
      })
    return Gesture.Race(pan, tap)
  }, [offset, from, reduced, play])

  const light = useMemo(
    () => daylight(preview ?? base, lat, lon),
    [preview, base, lat, lon]
  )
  const moment = momentOf(light)
  const label = [
    translate('SKY.label'),
    translate('SKY.' + moment),
    preview === undefined ? '' : localizedFormat(new Date(preview), 'HH:mm')
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={translate(reduced ? 'SKY.still' : 'SKY.hint')}
        onAccessibilityTap={play}
        testID="nyxo-sky"
        style={{
          position: 'absolute',
          top: -above,
          bottom: 0,
          left: -gutter,
          right: -gutter
        }}
        collapsable={false}>
        {!Sky && <SkyFallback light={light} />}
        {Sky && (
          <Sky
            style={StyleSheet.absoluteFill}
            animatedProps={props}
            pointerEvents="none"
            accessible={false}
          />
        )}
        {preview !== undefined && (
          <View
            testID="sky-time"
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: above + chip,
              right: gutter,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 12,
              backgroundColor: '#17132dcc'
            }}>
            <Text style={[ui.accent, { fontVariant: ['tabular-nums'] }]}>
              {localizedFormat(new Date(preview), 'HH:mm')}
            </Text>
          </View>
        )}
      </View>
    </GestureDetector>
  )
}
