import { WIDTH } from '@helpers/Dimensions'
import { FC } from 'react'
import { ViewStyle } from 'react-native'
import Animated, {
  SharedValue,
  interpolate,
  useAnimatedStyle,
  Extrapolation
} from 'react-native-reanimated'
import styled from 'styled-components/native'

export type Props = {
  data: Array<unknown>
  scrollX: SharedValue<number>
  style?: ViewStyle
  dotStyle?: ViewStyle
  inActiveDotOpacity?: number
  expandingDotWidth?: number
  width?: number
}

type DotProps = {
  index: number
  scrollX: SharedValue<number>
  width: number
  dotStyle?: ViewStyle
  inActiveDotOpacity: number
  expandingDotWidth: number
  dotWidth: number
}

const AnimatedDot: FC<DotProps> = ({
  index,
  scrollX,
  width,
  dotStyle,
  inActiveDotOpacity,
  expandingDotWidth,
  dotWidth
}) => {
  const animatedStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width]

    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [inActiveDotOpacity, 1, inActiveDotOpacity],
      Extrapolation.CLAMP
    )
    const widthValue = interpolate(
      scrollX.value,
      inputRange,
      [dotWidth, expandingDotWidth, dotWidth],
      Extrapolation.CLAMP
    )

    return {
      opacity,
      width: widthValue
    }
  })

  return <Dot style={[dotStyle, animatedStyle]} />
}

export const ExpandingDot: FC<Props> = ({
  scrollX,
  data,
  dotStyle,
  style,
  inActiveDotOpacity,
  expandingDotWidth,
  width = WIDTH
}) => {
  const defaultProps = {
    inActiveDotOpacity: inActiveDotOpacity || 0.5,
    expandingDotWidth: expandingDotWidth || 20,
    dotWidth: (dotStyle?.width as number) || 10
  }

  return (
    <Container style={style}>
      {data.map((_, index: number) => (
        <AnimatedDot
          key={`dot-${index}`}
          index={index}
          scrollX={scrollX}
          width={width}
          dotStyle={dotStyle}
          inActiveDotOpacity={defaultProps.inActiveDotOpacity}
          expandingDotWidth={defaultProps.expandingDotWidth}
          dotWidth={defaultProps.dotWidth}
        />
      ))}
    </Container>
  )
}

const Container = styled.View`
  position: absolute;
  bottom: 0px;
  flex-direction: row;
`

const Dot = styled(Animated.View)`
  width: 10px;
  height: 10px;
  background-color: ${({ theme }) => theme.accent};
  border-radius: 5px;
  margin: 0px 5px;
`
