import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native'
import type { ReactNode } from 'react'
import { fonts, palette } from '@styles/themes'
import AmbientBackground from '@components/AmbientBackground'
import SfIcon from '@components/SfIcon'
import translate, { localizedFormat } from '@config/i18n'
import { formatMinutes } from '@helpers/sleep/habitual'
import type { sleepPattern } from '@helpers/evening'

export const words = (key: string, params?: Record<string, string | number>) =>
  translate('EVENING.' + key, params)
export const clock = (time: Date) => localizedFormat(time, 'HH:mm')
export const span = (minutes: number) =>
  minutes < 60
    ? minutes + ' min'
    : Math.floor(minutes / 60) +
      ' h ' +
      String(minutes % 60).padStart(2, '0') +
      ' min'
export const ui = StyleSheet.create({
  tile: {
    backgroundColor: palette.surface,
    borderRadius: 23,
    borderCurve: 'continuous',
    padding: 18,
    gap: 12
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    fontFamily: fonts.bold,
    color: palette.text,
    fontSize: 19,
    letterSpacing: -0.35
  },
  big: {
    fontFamily: fonts.bold,
    color: '#ffe0b0',
    fontSize: 35,
    letterSpacing: -1,
    fontVariant: ['tabular-nums']
  },
  body: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 22,
    color: '#e6e1fa'
  },
  note: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: '#bcb4d4'
  },
  accent: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    color: '#c4b8ff'
  },
  primary: {
    backgroundColor: '#c9bdff',
    borderRadius: 17,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  center: { textAlign: 'center' },
  link: { color: '#d1c6ff', fontFamily: fonts.bold, fontSize: 15 },
  bar: {
    height: 6,
    borderRadius: 10,
    backgroundColor: '#393158',
    overflow: 'hidden'
  }
})
export function Page({ children }: { children: ReactNode }) {
  return (
    <AmbientBackground style={{ flex: 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 52, gap: 14 }}>
        {children}
      </ScrollView>
    </AmbientBackground>
  )
}
export function Tap({
  onPress,
  label,
  soft = false,
  disabled = false
}: {
  onPress: () => void
  label: string
  soft?: boolean
  disabled?: boolean
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        ui.primary,
        soft && { backgroundColor: '#2b2349' },
        disabled && { opacity: 0.55 }
      ]}>
      <Text style={[ui.link, ui.center, !soft && { color: '#1b133e' }]}>
        {label}
      </Text>
    </TouchableOpacity>
  )
}
export function Door({
  title,
  hint,
  icon,
  onPress
}: {
  title: string
  hint?: string
  icon: string
  onPress: () => void
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[ui.line, { minHeight: 50 }]}>
      <View
        style={{ backgroundColor: '#312857', padding: 10, borderRadius: 15 }}>
        <SfIcon name={icon} tint="#cebcff" />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[ui.title, { fontSize: 16 }]}>{title}</Text>
        {hint && <Text style={ui.note}>{hint}</Text>}
      </View>
      <SfIcon name="chevron.right" tint="#a79dca" size={14} />
    </TouchableOpacity>
  )
}
export function patternText(pattern: ReturnType<typeof sleepPattern>) {
  if (!pattern) return words('insufficient')
  const late = pattern.latest
  return late
    ? words('weekday', {
        day: localizedFormat(late.day, 'cccc'),
        count: late.count,
        minutes: late.delay
      })
    : words('usual', {
        time: formatMinutes(pattern.usual),
        minutes: pattern.spread
      })
}
