import 'styled-components'
import 'styled-components/native'

interface NyxoTheme {
  mode?: string
  PRIMARY_BACKGROUND_COLOR?: string
  SECONDARY_BACKGROUND_COLOR?: string

  SECONDARY_BACKGROUND_COLOR_TRANSPARENT?: string
  SURFACE_RAISED: string
  BORDER_COLOR: string

  PRIMARY_TEXT_COLOR?: string
  SECONDARY_TEXT_COLOR?: string
  TERTIARY_TEXT_COLOR: string
  ICON_COLOR: string
  PRIMARY_BUTTON_COLOR?: string
  SECONDARY_BUTTON_COLOR?: string
  HAIRLINE_COLOR?: string
  GRADIENT: string[]
  SHADOW: string

  FONT_REGULAR: string
  FONT_MEDIUM: string
  FONT_BOLD: string
  accent: string
  accentSoft: string
  pink: string
  amber: string

  primaryBoneColer: string
  SecondaryBoneColor: string
}

declare module 'styled-components' {
  export interface DefaultTheme extends NyxoTheme {}
}

declare module 'styled-components/native' {
  export interface DefaultTheme extends NyxoTheme {}
}
