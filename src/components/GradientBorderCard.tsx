import { FC, ReactNode } from 'react'
import { StyleProp, ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import styled from 'styled-components/native'
import { palette } from '@styles/themes'

type Props = {
  children: ReactNode
  /** Inner padding; defaults to 20 */
  style?: StyleProp<ViewStyle>
  radius?: number
}

/**
 * A dark card wrapped in a 1px signature-gradient border — the "this is the
 * one thing to do right now" surface. Use sparingly: one per screen.
 */
const GradientBorderCard: FC<Props> = ({ children, style, radius = 22 }) => (
  <LinearGradient
    colors={palette.gradient}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={{ borderRadius: radius, borderCurve: 'continuous', padding: 1.2 }}>
    <Inner
      style={[
        { borderRadius: radius - 1.2, borderCurve: 'continuous' },
        style
      ]}>
      {children}
    </Inner>
  </LinearGradient>
)

export default GradientBorderCard

const Inner = styled.View`
  padding: 20px;
  background-color: ${({ theme }) => theme.SECONDARY_BACKGROUND_COLOR};
`
