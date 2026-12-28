import { FC, ReactNode } from 'react'
import { StyleProp, TouchableOpacity, ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import styled from 'styled-components/native'
import { palette } from '@styles/themes'
import SfIcon from '@components/SfIcon'
import translate from '@config/i18n'

type Variant = 'gradient' | 'white' | 'ghost'

type Props = {
  /** Translation key, or literal text when `literal` is set */
  title: string
  literal?: boolean
  onPress: () => void
  variant?: Variant
  icon?: string
  disabled?: boolean
  /** Fully rounded pill instead of a rounded rect */
  pill?: boolean
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

/**
 * The app's primary action. `gradient` is the signature CTA (one per
 * screen), `white` the onboarding-style pill on dark hero grounds, `ghost`
 * the quiet secondary.
 */
const GradientButton: FC<Props> = ({
  title,
  onPress,
  variant = 'gradient',
  icon,
  disabled,
  pill,
  literal,
  style
}) => {
  const radius = pill ? 999 : 16
  const textColor =
    variant === 'gradient'
      ? '#FFFFFF'
      : variant === 'white'
        ? palette.background
        : palette.text

  const content = (
    <Row>
      {icon && <SfIcon name={icon} size={16} tint={textColor} />}
      <Label style={{ color: textColor }}>
        {literal ? title : translate(title)}
      </Label>
    </Row>
  )

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      style={[{ opacity: disabled ? 0.5 : 1 }, style]}>
      {variant === 'gradient' ? (
        <LinearGradient
          colors={palette.gradient}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{
            borderRadius: radius,
            borderCurve: 'continuous',
            paddingVertical: 15,
            paddingHorizontal: 20,
            boxShadow: '0px 8px 22px rgba(190, 90, 200, 0.35)'
          }}>
          {content}
        </LinearGradient>
      ) : (
        <Solid
          $variant={variant}
          style={{ borderRadius: radius, borderCurve: 'continuous' }}>
          {content}
        </Solid>
      )}
    </TouchableOpacity>
  )
}

export default GradientButton

const Solid = styled.View<{ $variant: Variant }>`
  padding: 15px 20px;
  background-color: ${({ $variant }) =>
    $variant === 'white' ? '#FFFFFF' : 'transparent'};
  ${({ $variant, theme }) =>
    $variant === 'ghost' ? `border: 1px solid ${theme.BORDER_COLOR};` : ''}
`

const Row = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 8px;
`

const Label = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 16px;
`
