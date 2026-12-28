import { View } from 'react-native'
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop
} from 'react-native-svg'
import { momentOf } from '@helpers/daylight'

// Zenith, middle and horizon, then three ridges from far to near.
const palettes = {
  night: ['#12143a', '#232a63', '#4b4c8c', '#3d4480', '#262b57', '#171a3a'],
  dawn: ['#2b2f60', '#6d608f', '#eba6a5', '#a187ad', '#6b5a80', '#3a3350'],
  sunrise: ['#2f4a7d', '#7f8bb2', '#ffc697', '#cda79c', '#8c7d72', '#4c4a45'],
  day: ['#245b99', '#4c8fcd', '#b9dcee', '#a9c4cf', '#6a917f', '#365445'],
  sunset: ['#353468', '#8a5f94', '#ff9d68', '#c98579', '#86594f', '#432f3a'],
  dusk: ['#1e1a45', '#5a3f7c', '#cf7690', '#82639e', '#49387a', '#251d42']
}

// The same moment of the day, drawn flat where the native view is missing.
export default function SkyFallback({ light }: { light: number[] }) {
  const [top, middle, low, far, hill, near] = palettes[momentOf(light)]
  const stars = Math.max(0, light[0] + 0.5 * light[5])
  return (
    <View
      accessible={false}
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        justifyContent: 'flex-end',
        backgroundColor: top
      }}>
      <Svg
        viewBox="0 0 360 204"
        width="100%"
        style={{ aspectRatio: 360 / 204 }}>
        <Defs>
          <LinearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={top} />
            <Stop offset="0.62" stopColor={middle} />
            <Stop offset="0.9" stopColor={low} />
          </LinearGradient>
          <LinearGradient id="shore" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={near} />
            <Stop offset="1" stopColor="#130e2a" />
          </LinearGradient>
        </Defs>
        <Rect width="360" height="204" fill="url(#sky)" />
        {stars > 0.05 &&
          Array.from({ length: 42 }, (_, i) => (
            <Circle
              key={i}
              cx={8 + ((i * 61) % 344)}
              cy={8 + ((i * i * 11) % 101)}
              r={i % 8 === 0 ? 1.1 : 0.6}
              fill="#f3ecff"
              opacity={stars * (0.28 + (i % 6) / 9)}
            />
          ))}
        <Circle
          cx={light[9]}
          cy={light[10]}
          r="13"
          fill="#fff6e4"
          opacity={light[11]}
        />
        <Circle
          cx={light[6]}
          cy={light[7]}
          r="13"
          fill="#fff0c4"
          opacity={light[8]}
        />
        <Path
          d="M0 141 L52 133 104 139 148 124 176 112 214 93 240 116 268 121 288 104 312 114 340 95 360 92 V204 H0Z"
          fill={far}
        />
        <Path
          d="M0 142 Q76 134 142 146 T241 143 Q290 138 360 128 V204 H0Z"
          fill={hill}
        />
        <Path d="M0 168 Q99 160 194 190 T360 168 V204 H0Z" fill="url(#shore)" />
      </Svg>
    </View>
  )
}
