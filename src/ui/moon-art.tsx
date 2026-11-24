import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Mask, Rect } from 'react-native-svg';

import { color } from './theme';

/** Fixed, so the sky is the same every time: x, y as fractions, and radius in points. */
const STARS: [number, number, number][] = [
  [0.12, 0.14, 1.6],
  [0.31, 0.06, 1],
  [0.72, 0.1, 1.4],
  [0.9, 0.24, 1],
  [0.06, 0.42, 1.1],
  [0.94, 0.52, 1.6],
  [0.18, 0.72, 1],
  [0.84, 0.78, 1.2],
  [0.42, 0.9, 1.4],
  [0.64, 0.94, 1],
  [0.27, 0.32, 0.8],
  [0.78, 0.4, 0.8],
];

/**
 * The night as line art: a white crescent, thin orbits turning slowly around it, a few stars.
 * The orbits stand still under reduced motion.
 */
export function MoonArt({ size }: { size: number }) {
  const c = size / 2;
  const r = size * 0.24;
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withRepeat(withTiming(360, { duration: 90000, easing: Easing.linear, reduceMotion: ReduceMotion.System }), -1, false);
  }, [turn]);
  const orbit = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const counter = useAnimatedStyle(() => ({ transform: [{ rotate: `${-turn.value * 0.6}deg` }] }));

  const layer = { position: 'absolute', width: size, height: size } as const;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} style={layer}>
        {STARS.map(([x, y, s], i) => (
          <Circle key={i} cx={x * size} cy={y * size} r={s} fill={color.ink} opacity={0.35 + (i % 3) * 0.2} />
        ))}
      </Svg>
      <Animated.View style={[layer, orbit]}>
        <Svg width={size} height={size}>
          <Ellipse cx={c} cy={c} rx={r * 1.55} ry={r * 0.62} stroke={color.ink} strokeOpacity={0.5} strokeWidth={1.2} fill="none" transform={`rotate(-28 ${c} ${c})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[layer, counter]}>
        <Svg width={size} height={size}>
          <Ellipse cx={c} cy={c} rx={r * 1.32} ry={r * 0.92} stroke={color.ink} strokeOpacity={0.28} strokeWidth={1} fill="none" transform={`rotate(24 ${c} ${c})`} />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} style={layer}>
        <Defs>
          {/* The crescent: the full moon with an offset disc taken away. */}
          <Mask id="crescent" maskUnits="userSpaceOnUse" x={0} y={0} width={size} height={size}>
            <Rect x={0} y={0} width={size} height={size} fill="#000" />
            <Circle cx={c} cy={c} r={r} fill="#fff" />
            <Circle cx={c + r * 0.42} cy={c - r * 0.3} r={r * 0.86} fill="#000" />
          </Mask>
        </Defs>
        <Circle cx={c} cy={c} r={r} fill={color.ink} mask="url(#crescent)" />
      </Svg>
    </View>
  );
}
