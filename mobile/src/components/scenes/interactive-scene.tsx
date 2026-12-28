import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import {
  AppState,
  Image,
  StyleSheet,
  TurboModuleRegistry,
  View
} from 'react-native'
import { useIsFocused } from 'expo-router'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useReducedMotion } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import type { Illustration } from './landscape'
import type { SleepStage } from '@typings/Sleepdata'
import { palette } from '@styles/themes'

// Keep native bindings and Three.js off the launch path. Older dev clients and
// devices without a GPU can still use every time and date control.
function surfaceComponent() {
  if (process.env.EXPO_OS === 'web' || !TurboModuleRegistry.get('WebGPUModule'))
    return null
  try {
    return (require('./surface') as typeof import('./surface')).Surface
  } catch {
    return null
  }
}

type ScrubProps = {
  select: (p: number) => void
  children: ReactNode
  testID: string
}
export function Scrub({ select, children, testID }: ScrubProps) {
  const [width, measure] = useState(0)
  const callback = useRef(select)
  callback.current = select
  const send = useCallback((p: number) => callback.current(p), [])
  const gestures = useMemo(() => {
    const update = (x: number) => {
      'worklet'
      if (width) scheduleOnRN(send, Math.max(0, Math.min(1, x / width)))
    }
    const pan = Gesture.Pan()
      .activeOffsetX([-8, 8])
      .failOffsetY([-9, 9])
      .onUpdate((e) => update(e.x))
    const tap = Gesture.Tap()
      .maxDistance(9)
      .onEnd((e, ok) => {
        if (ok) update(e.x)
      })
    return Gesture.Race(pan, tap)
  }, [send, width])
  return (
    <GestureDetector gesture={gestures}>
      <View
        testID={testID}
        collapsable={false}
        onLayout={(e) => measure(e.nativeEvent.layout.width)}>
        {children}
      </View>
    </GestureDetector>
  )
}

function Artwork({
  illustration,
  position,
  time,
  lights,
  stage,
  background,
  width,
  height
}: {
  illustration: Illustration
  position: number
  time?: number
  lights?: number
  stage?: SleepStage
  background: string
  width: number
  height: number
}) {
  const [Surface] = useState(surfaceComponent)
  const [loaded, setLoaded] = useState(false)
  const still = useReducedMotion()
  const [active, setActive] = useState(AppState.currentState !== 'background')
  const focused = useIsFocused()
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) =>
      setActive(state === 'active')
    )
    return () => sub.remove()
  }, [])
  const pose = useMemo(
    () => ({ position, time, lights, stage, still }),
    [position, time, lights, stage, still]
  )
  const visible = focused && active
  useEffect(() => {
    if (!visible) setLoaded(false)
  }, [visible])
  return (
    <>
      {visible && Surface && (
        <Surface {...{ illustration, pose, width, height }} ready={setLoaded} />
      )}
      {(!visible || !loaded) && (
        <Image
          resizeMode={illustration.kind === 'globe' ? 'contain' : 'cover'}
          accessible={false}
          style={[
            StyleSheet.absoluteFill,
            { width, height, backgroundColor: background }
          ]}
          source={
            illustration.kind === 'globe'
              ? require('../../../assets/scenes/Globe.png')
              : require('../../../assets/scenes/River.jpg')
          }
        />
      )}
    </>
  )
}

export function InteractiveScene({
  illustration,
  position,
  time,
  select,
  lights,
  stage,
  height,
  background = illustration.kind === 'globe' ? 'transparent' : palette.surface
}: {
  illustration: Illustration
  position: number
  time?: number
  select: (position: number) => void
  lights?: number
  stage?: SleepStage
  height: number
  background?: string
}) {
  const [width, measure] = useState(0)
  return (
    <Scrub select={select} testID={illustration.kind + '-scene'}>
      <View
        pointerEvents="none"
        style={{
          height,
          backgroundColor: background,
          alignItems: 'center',
          borderRadius: illustration.kind === 'globe' ? 0 : 18,
          borderCurve: 'continuous',
          overflow: 'hidden'
        }}
        onLayout={(e) => measure(Math.round(e.nativeEvent.layout.width))}>
        {width > 0 && (
          <Artwork
            key={width + '-' + height}
            {...{
              width,
              height,
              illustration,
              position,
              time,
              lights,
              stage,
              background
            }}
          />
        )}
      </View>
    </Scrub>
  )
}
