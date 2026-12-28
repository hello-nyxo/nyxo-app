import { StyleSheet } from 'react-native'
import { DefaultTheme } from 'styled-components'

/**
 * Nyxo's single visual world: a deep night-purple ground, violet accents,
 * and one signature gradient (violet → pink → amber) reserved for primary
 * CTAs, progress and hero line-art. Everything else stays flat.
 */
export const palette = {
  background: '#0D0A1C',
  surface: '#17122D',
  surfaceRaised: '#201A3B',
  border: 'rgba(178, 160, 255, 0.14)',
  borderStrong: 'rgba(178, 160, 255, 0.28)',

  text: '#F4F1FF',
  textSecondary: 'rgba(216, 208, 242, 0.7)',
  textTertiary: 'rgba(216, 208, 242, 0.45)',

  violet: '#8B7CF6',
  violetDeep: '#6D5DF6',
  violetSoft: 'rgba(139, 124, 246, 0.16)',
  pink: '#EC4899',
  amber: '#F5A524',
  success: '#5EE0A0',
  danger: '#FF6B8A',

  /** The signature gradient. CTAs, progress, hero art only. */
  gradient: ['#8B5CF6', '#EC4899', '#F5A524'] as const,
  /** Cooler two-stop for rings and small progress. */
  gradientCool: ['#6D5DF6', '#B06AF7'] as const,
  /** Hero ground */
  heroGradient: ['#2A1F5E', '#160F35', '#0D0A1C'] as const,
  heroOvertimeGradient: ['#4A1A3A', '#2A0F24', '#0D0A1C'] as const
}

export const nightTheme: DefaultTheme = {
  mode: 'dark',
  PRIMARY_BACKGROUND_COLOR: palette.background,
  SECONDARY_BACKGROUND_COLOR: palette.surface,
  SECONDARY_BACKGROUND_COLOR_TRANSPARENT: 'rgba(23, 18, 45, 0.6)',
  SURFACE_RAISED: palette.surfaceRaised,
  BORDER_COLOR: palette.border,

  PRIMARY_TEXT_COLOR: palette.text,
  SECONDARY_TEXT_COLOR: palette.textSecondary,
  TERTIARY_TEXT_COLOR: palette.textTertiary,
  ICON_COLOR: palette.text,
  PRIMARY_BUTTON_COLOR: palette.violet,
  SECONDARY_BUTTON_COLOR: palette.violet,
  HAIRLINE_COLOR: palette.border,
  GRADIENT: ['rgba(13,10,28,0)', 'rgba(13,10,28,0)', 'rgba(13,10,28,1)'],
  SHADOW: '0px 10px 26px rgba(5, 3, 16, 0.45)',
  accent: palette.violet,
  accentSoft: palette.violetSoft,
  pink: palette.pink,
  amber: palette.amber,

  FONT_REGULAR: 'Montserrat-Regular',
  FONT_MEDIUM: 'Montserrat-Medium',
  FONT_BOLD: 'Montserrat-Bold',

  primaryBoneColer: palette.surface,
  SecondaryBoneColor: palette.surfaceRaised
}

export const constants = {
  hairlineWidth: StyleSheet.hairlineWidth
}

export const fonts = {
  regular: 'Montserrat-Regular',
  medium: 'Montserrat-Medium',
  bold: 'Montserrat-Bold',

  domine: 'Domine-Regular',
  domineBold: 'Domine-Bold'
}
