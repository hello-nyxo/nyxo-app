import { type ReactNode } from 'react'
import { View } from 'react-native'
import { Scrub } from './interactive-scene'

type Props = {
  testID: string
  label: string
  value: string
  position: number
  select: (p: number) => void
  adjust: (delta: number) => void
  children?: ReactNode
  /** Height of a track that draws its own bands */
  track?: number
}

export function SeekBar({
  testID,
  label,
  value,
  position,
  select,
  adjust,
  children,
  track = 16
}: Props) {
  return (
    <Scrub select={select} testID={testID}>
      <View
        pointerEvents="none"
        style={{ height: 44, justifyContent: 'center' }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          adjust(e.nativeEvent.actionName === 'increment' ? 1 : -1)
        }>
        <View
          style={{
            backgroundColor: '#42395c',
            height: children ? track : 6,
            borderRadius: 5,
            overflow: 'hidden'
          }}>
          {children ?? (
            <View
              style={{
                height: 6,
                width: `${position * 100}%`,
                backgroundColor: '#bfb1ff'
              }}
            />
          )}
        </View>
        <View
          style={{
            position: 'absolute',
            left: `${position * 100}%`,
            marginLeft: -5,
            width: 10,
            height: Math.max(32, track + 10),
            borderWidth: 2,
            borderColor: '#1a1532',
            backgroundColor: '#fff8eb',
            borderRadius: 6
          }}
        />
      </View>
    </Scrub>
  )
}
