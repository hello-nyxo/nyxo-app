import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, Mask, Path, Text as SvgText } from 'react-native-svg';

import { duration, time, twelveHour, type Night } from '@/health/night';
import { wall } from '@/lib/zone';
import { useSettings } from '@/settings';

import { color, font, stageColor } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Angle in degrees for a time of day: midnight (or noon and midnight, on 12 hours) at the top. */
function angle(ms: number, offset: number, hours: 12 | 24) {
  const d = wall(ms, offset);
  return (((d.getHours() % hours) * 60 + d.getMinutes() + d.getSeconds() / 60) / (hours * 60)) * 360;
}

function point(c: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: c + r * Math.cos(rad), y: c + r * Math.sin(rad) };
}

function arc(c: number, r: number, from: number, to: number) {
  const sweep = (to - from + 360) % 360 || 0.01;
  const a = point(c, r, from);
  const b = point(c, r, from + sweep);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

/**
 * The night on a clock face, 12 or 24 hours as set in Profile: the stage-coloured arc sweeps
 * round from bedtime (mint) to wake-up (warm) when it appears. `bare` drops the numbers and
 * the text in the middle, for small sizes.
 */
export function SleepClock({ night, size, bare }: { night: Night; size: number; bare?: boolean }) {
  const { clock } = useSettings();
  const hours = clock === '12' ? 12 : clock === '24' ? 24 : twelveHour() ? 12 : 24;
  const RING = bare ? Math.max(8, size * 0.12) : 22;
  const c = size / 2;
  const r = c - RING / 2 - 2;
  const from = angle(night.start, night.offset, hours);
  const to = angle(night.end, night.offset, hours);
  const sweep = (to - from + 360) % 360;
  const start = point(c, r, from);
  const end = point(c, r, to);

  // The sweep: a mask drawn round the dial from bedtime, uncovering the night as it goes.
  const length = 2 * Math.PI * r;
  const drawn = (length * sweep) / 360;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(120, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [night.id, hours, progress]);
  const reveal = useAnimatedProps(() => ({ strokeDashoffset: drawn * (1 - progress.value) }));
  const wake = useAnimatedProps(() => ({ opacity: progress.value > 0.97 ? 1 : 0 }));

  const ticks = bare ? (hours === 12 ? [0, 3, 6, 9] : [0, 6, 12, 18]) : Array.from({ length: hours }, (_, h) => h);
  const major = (h: number) => h % (hours === 12 ? 3 : 6) === 0;
  const id = `sweep-${night.id}-${size}`;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          {/* The whole dial, in its own units: by default a mask only covers the arcs' outline, clipping their stroke. */}
          <Mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={size} height={size}>
            <AnimatedCircle
              cx={c}
              cy={c}
              r={r}
              stroke="#fff"
              strokeWidth={RING + 4}
              fill="none"
              strokeDasharray={`${drawn} ${length}`}
              transform={`rotate(${from - 90} ${c} ${c})`}
              animatedProps={reveal}
            />
          </Mask>
        </Defs>
        <Circle cx={c} cy={c} r={r} stroke={color.raised} strokeWidth={RING} fill="none" />
        {ticks.map((h) => {
          const deg = (h / hours) * 360;
          const inner = r - RING / 2 - (bare ? 3 : 8);
          const p1 = point(c, inner, deg);
          const p2 = point(c, bare ? inner - 4 : r - RING / 2 - (major(h) ? 16 : 12), deg);
          return (
            <Line
              key={h}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={major(h) ? color.ink2 : color.ink3}
              strokeWidth={major(h) ? 2 : 1}
              strokeLinecap="round"
            />
          );
        })}
        {bare
          ? null
          : // Small dials label only top and bottom, so the side labels don't crowd the duration.
            ticks.filter((h) => major(h) && (size >= 300 || h % (hours / 2) === 0)).map((h) => {
              const p = point(c, r - RING / 2 - 30, (h / hours) * 360);
              const label = hours === 12 ? String(h || 12) : String(h).padStart(2, '0');
              return (
                <SvgText key={h} x={p.x} y={p.y + 4} fill={color.ink3} fontSize={12} fontFamily={font.strong} textAnchor="middle">
                  {label}
                </SvgText>
              );
            })}
        <G mask={`url(#${id})`}>
          {night.segments.map((s, i) => (
            <Path
              key={i}
              d={arc(c, r, angle(s.start, night.offset, hours), angle(s.end, night.offset, hours))}
              stroke={stageColor[s.stage]}
              strokeWidth={RING}
              fill="none"
            />
          ))}
        </G>
        <Circle cx={start.x} cy={start.y} r={RING * 0.36} fill={color.mint} stroke={color.surface} strokeWidth={RING * 0.14} />
        <AnimatedCircle cx={end.x} cy={end.y} r={RING * 0.36} fill={color.wake} stroke={color.surface} strokeWidth={RING * 0.14} animatedProps={wake} />
      </Svg>
      {bare ? null : (
        <View className="absolute inset-0 items-center justify-center gap-1">
          {/* Sized to the dial so it clears the hour labels at any size. */}
          <Text className="font-display text-ink tabular-nums" style={{ fontSize: size * 0.15, lineHeight: size * 0.175 }} selectable>
            {duration(night.asleep)}
          </Text>
          <Text className="font-ui text-ink-2 tabular-nums" style={{ fontSize: Math.max(13, size * 0.046) }} selectable>
            {time(night.start, night.offset)} – {time(night.end, night.offset)}
          </Text>
        </View>
      )}
    </View>
  );
}
