import { FC, ReactNode } from 'react'
import { StyleProp, ViewStyle } from 'react-native'
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import styled from 'styled-components/native'
import { palette } from '@styles/themes'

type Props = {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}

const glassAvailable = isLiquidGlassAvailable()

/**
 * The standard surface: violet-tinted liquid glass on iOS 26+, a raised
 * night-purple card elsewhere. Both carry the same hairline border so the
 * two renderings sit identically in a list. Callers control padding/radius
 * via `style`; radius defaults to 20.
 */
const GlassCard: FC<Props> = ({ children, style }) => {
  if (glassAvailable) {
    return (
      <GlassView
        tintColor="rgba(120, 100, 220, 0.16)"
        style={[
          {
            borderRadius: 20,
            borderCurve: 'continuous',
            padding: 20,
            borderWidth: 1,
            borderColor: palette.border
          },
          style
        ]}>
        {children}
      </GlassView>
    )
  }

  return (
    <Fallback style={[{ borderCurve: 'continuous' }, style]}>
      {children}
    </Fallback>
  )
}

export default GlassCard

const Fallback = styled.View`
  padding: 20px;
  border-radius: 20px;
  border: 1px solid ${({ theme }) => theme.BORDER_COLOR};
  background-color: ${({ theme }) => theme.SECONDARY_BACKGROUND_COLOR};
`
