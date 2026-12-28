import { FC, ReactNode } from 'react'
import { StyleProp, ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { palette } from '@styles/themes'

type Props = {
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * The night sky behind every screen: a deep purple wash that lightens toward
 * the top. It is the screen's ROOT view, not an absolute sibling — UIKit
 * collapses large titles only when the scroll view is the first subview at
 * every level, so the gradient is painted on the root's layer and the
 * ScrollView stays the first (and only) child.
 */
const AmbientBackground: FC<Props> = ({ children, style }) => (
  <LinearGradient
    colors={['#221A4C', '#130E2A', palette.background]}
    locations={[0, 0.38, 1]}
    start={{ x: 0.5, y: 0 }}
    end={{ x: 0.5, y: 1 }}
    style={[{ flex: 1 }, style]}>
    {children}
  </LinearGradient>
)

export default AmbientBackground
