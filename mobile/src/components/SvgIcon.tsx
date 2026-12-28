import React, { FC } from 'react'
import { ViewStyle } from 'react-native'
import Svg from 'react-native-svg'
import svgs from '../../assets/svgs'

interface SvgIconProps {
  fill?: string
  fillRule?: string
  height: number | string
  name?: string
  stroke?: string
  strokeWidth?: number | string
  style?: ViewStyle
  width: number | string
  viewBox?: string
}

const SvgIcon: FC<SvgIconProps> = ({
  name,
  fill,
  height,
  width,
  style,
  strokeWidth,
  fillRule,
  stroke,
  viewBox
}) => {
  if (!name || !(name in svgs)) {
    return null
  }

  const svgEl = svgs[name as keyof typeof svgs]

  if (!svgEl) {
    return null
  }

  const iconHeight = height && height.toString()
  const iconWidth = width && width.toString()
  const iconStrokeWidth = strokeWidth && strokeWidth.toString()

  const iconViewBox = viewBox ?? '0 0 100 100'

  return (
    <Svg
      height={iconHeight}
      width={iconWidth}
      viewBox={iconViewBox}
      style={style}>
      {React.cloneElement(svgEl, {
        fill,
        fillRule,
        stroke,
        strokeWidth: iconStrokeWidth
      })}
    </Svg>
  )
}

export default SvgIcon
