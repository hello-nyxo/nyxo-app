import { FC } from 'react'
import { StyleProp, ViewStyle } from 'react-native'
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Path,
  LinearGradient as SvgLinearGradient,
  Stop
} from 'react-native-svg'
import { palette } from '@styles/themes'

type ArtProps = {
  size: number
  /** 0..1 overall stroke opacity */
  opacity?: number
  style?: StyleProp<ViewStyle>
}

const GradientDefs: FC<{ id: string }> = ({ id }) => (
  <Defs>
    <SvgLinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <Stop offset="0" stopColor={palette.gradient[0]} />
      <Stop offset="0.55" stopColor={palette.gradient[1]} />
      <Stop offset="1" stopColor={palette.gradient[2]} />
    </SvgLinearGradient>
  </Defs>
)

/**
 * Fine-line geometric flower: `petals` rotated ellipses around a centre,
 * stroked with the signature gradient. Hero art for onboarding & paywall.
 */
export const LineArtFlower: FC<ArtProps & { petals?: number }> = ({
  size,
  petals = 8,
  opacity = 0.9,
  style
}) => {
  const c = size / 2
  const rx = size * 0.16
  const ry = size * 0.42
  return (
    <Svg width={size} height={size} style={style}>
      <GradientDefs id="flowerStroke" />
      <G opacity={opacity}>
        {Array.from({ length: petals }, (_, index) => (
          <Ellipse
            key={index}
            cx={c}
            cy={c}
            rx={rx}
            ry={ry}
            rotation={(180 / petals) * index}
            originX={c}
            originY={c}
            stroke="url(#flowerStroke)"
            strokeWidth={1}
            fill="none"
          />
        ))}
        <Circle
          cx={c}
          cy={c}
          r={size * 0.46}
          stroke="url(#flowerStroke)"
          strokeWidth={0.8}
          strokeOpacity={0.55}
          fill="none"
        />
        <Circle cx={c} cy={c} r={2.2} fill={palette.gradient[1]} />
      </G>
    </Svg>
  )
}

/**
 * Orbital rings with a few "planets": the quiet ornament in a hero card's
 * corner. Drawn slightly larger than its box so it bleeds off the edge.
 */
export const OrbitalOrnament: FC<ArtProps> = ({
  size,
  opacity = 0.55,
  style
}) => {
  const c = size / 2
  return (
    <Svg width={size} height={size} style={style}>
      <GradientDefs id="orbitStroke" />
      <G opacity={opacity}>
        <Ellipse
          cx={c}
          cy={c}
          rx={size * 0.46}
          ry={size * 0.2}
          rotation={-28}
          originX={c}
          originY={c}
          stroke="url(#orbitStroke)"
          strokeWidth={0.9}
          fill="none"
        />
        <Ellipse
          cx={c}
          cy={c}
          rx={size * 0.34}
          ry={size * 0.14}
          rotation={32}
          originX={c}
          originY={c}
          stroke="url(#orbitStroke)"
          strokeWidth={0.9}
          fill="none"
        />
        <Circle
          cx={c}
          cy={c}
          r={size * 0.09}
          stroke="url(#orbitStroke)"
          strokeWidth={0.9}
          fill="none"
        />
        <Circle
          cx={c + size * 0.31}
          cy={c - size * 0.2}
          r={2.4}
          fill={palette.amber}
        />
        <Circle
          cx={c - size * 0.3}
          cy={c + size * 0.09}
          r={1.8}
          fill={palette.pink}
        />
        <Circle
          cx={c + size * 0.05}
          cy={c + size * 0.24}
          r={1.4}
          fill="#FFFFFF"
        />
      </G>
    </Svg>
  )
}

/**
 * Fine-line moon: a faint full disc, a strong left limb, and a fan of
 * terminator arcs between the poles — the phases of a waxing crescent in
 * one drawing. Sibling of LineArtFlower; hero art for onboarding.
 */
export const LineArtMoon: FC<ArtProps> = ({ size, opacity = 0.9, style }) => {
  const c = size / 2
  const r = size * 0.4
  const top = `${c},${c - r}`
  const bottom = `${c},${c + r}`
  // Elliptical arc from pole to pole bulging left; rx shrinks toward the
  // centre line so each arc is a later terminator.
  const terminator = (rx: number): string =>
    `M ${top} A ${Math.max(rx, 0.01)},${r} 0 0,0 ${bottom}`
  const phases = [0.78, 0.58, 0.4, 0.24, 0.1]
  return (
    <Svg width={size} height={size} style={style}>
      <GradientDefs id="moonStroke" />
      <G opacity={opacity}>
        <Circle
          cx={c}
          cy={c}
          r={r}
          stroke="url(#moonStroke)"
          strokeWidth={0.8}
          strokeOpacity={0.35}
          fill="none"
        />
        <Path
          d={terminator(r)}
          stroke="url(#moonStroke)"
          strokeWidth={1.4}
          fill="none"
        />
        {phases.map((share, index) => (
          <Path
            key={share}
            d={terminator(r * share)}
            stroke="url(#moonStroke)"
            strokeWidth={index === 1 ? 1.2 : 0.8}
            strokeOpacity={index === 1 ? 1 : 0.55}
            fill="none"
          />
        ))}
        <Ellipse
          cx={c}
          cy={c}
          rx={size * 0.48}
          ry={size * 0.16}
          rotation={-22}
          originX={c}
          originY={c}
          stroke="url(#moonStroke)"
          strokeWidth={0.8}
          strokeOpacity={0.6}
          fill="none"
        />
        <Circle
          cx={c + size * 0.3}
          cy={c - size * 0.32}
          r={2.4}
          fill={palette.amber}
        />
        <Circle
          cx={c + size * 0.4}
          cy={c - size * 0.1}
          r={1.6}
          fill="#FFFFFF"
        />
        <Circle
          cx={c + size * 0.24}
          cy={c + size * 0.36}
          r={1.8}
          fill={palette.pink}
        />
        <Circle
          cx={c - size * 0.42}
          cy={c - size * 0.08}
          r={1.3}
          fill="#FFFFFF"
        />
      </G>
    </Svg>
  )
}
