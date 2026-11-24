// Charts take data oldest first and a `selected` index; drag to scrub, tap a night to open it.
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { Bar } from '@/health/history';
import { time, type Night } from '@/health/night';
import type { Point } from '@/health/types';
import { wall } from '@/lib/zone';

import { Scrub } from './scrub';
import { color, font } from './theme';

const H = 3600 * 1000;
const DIM = 0.35;
const open = (n?: Night) => n && router.push(`/trends/${n.id}`);

type Selectable = {
  selected?: number;
  onSelect: (index: number | undefined) => void;
};

/**
 * Hours asleep per bar (a night, or a week's or month's average) on a 5–9 h scale with an 8 h
 * line. Bars of 7 h or more are bright; the latest is lit. Tapping a single night opens it.
 */
export function SleepBars({ bars, width, height = 140, selected, onSelect }: { bars: Bar[]; width: number; height?: number } & Selectable) {
  // 5–9 h, widened so the shortest and longest bars still read.
  const values = bars.flatMap((b) => b.asleep ?? []);
  const min = Math.max(0, Math.min(5, Math.floor(Math.min(...values) / H) - 1)) * H;
  const max = Math.max(9, Math.ceil(Math.max(...values) / H)) * H;
  const y = (ms: number) => ((Math.min(Math.max(ms, min), max) - min) / (max - min)) * height;
  const gap = bars.length > 20 ? 3 : 6;
  const bar = Math.max(3, (width - gap * (bars.length - 1)) / Math.max(bars.length, 1));
  const y8 = height - y(8 * H);
  return (
    <Scrub count={bars.length} onIndex={onSelect} onTap={(i) => bars[i]?.nights.length === 1 && open(bars[i].nights[0])}>
      <View style={{ width, height }}>
        <Svg width={width} height={height} style={{ position: 'absolute' }}>
          <Line x1={0} x2={width} y1={y8} y2={y8} stroke={color.ink3} strokeDasharray="3 4" />
        </Svg>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap, height }}>
          {bars.map((b, i) => (
            <View
              key={b.key}
              style={{
                width: bar,
                height: b.asleep === undefined ? 0 : Math.max(Math.min(bar, 8), y(b.asleep)),
                borderRadius: Math.min(bar / 2, 6),
                borderCurve: 'continuous',
                opacity: selected === undefined || selected === i ? 1 : DIM,
                // Monochrome: the latest night white, 7 h+ lighter, the rest quiet.
                backgroundColor:
                  selected === i || (selected === undefined && i === bars.length - 1)
                    ? color.ink
                    : (b.asleep ?? 0) >= 7 * H
                      ? 'rgba(245,245,247,0.5)'
                      : 'rgba(245,245,247,0.22)',
              }}
            />
          ))}
        </View>
      </View>
    </Scrub>
  );
}

const FROM = 20; // 20:00
const SPAN = 16; // to 12:00
/** Hours past 20:00, so bedtimes and wake-ups sit on one axis across midnight. */
export const clockHours = (ms: number, offset?: number) => {
  const d = wall(ms, offset);
  return (d.getHours() + d.getMinutes() / 60 - FROM + 24) % 24;
};

/**
 * Bedtime to wake-up per night on a 20:00–12:00 axis: the shape of a sleep schedule. `window` (hours
 * after noon, from the chronotype) shades the hour your body clock makes falling asleep easiest.
 */
export function ScheduleChart({
  nights,
  width,
  height = 180,
  selected,
  onSelect,
  window,
}: { nights: Night[]; width: number; height?: number; window?: [number, number] } & Selectable) {
  const pos = (ms: number, offset: number) => (Math.min(clockHours(ms, offset), SPAN) / SPAN) * height;
  const at = (hoursAfterNoon: number) => (Math.min(Math.max(hoursAfterNoon - (FROM - 12), 0), SPAN) / SPAN) * height;
  const inner = width - 32;
  const step = inner / Math.max(nights.length, 1);
  const cx = (i: number) => i * step + step / 2;
  const faded = (i: number) => (selected === undefined || selected === i ? 1 : DIM);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ height, justifyContent: 'space-between' }}>
        {['20', '00', '04', '08', '12'].map((h) => (
          <Text key={h} style={{ fontFamily: font.strong, fontSize: 11, color: color.ink3 }}>
            {h}
          </Text>
        ))}
      </View>
      <Scrub count={nights.length} onIndex={onSelect} onTap={(i) => open(nights[i])}>
        <Svg width={inner} height={height}>
          {window ? <Rect x={0} y={at(window[0])} width={inner} height={at(window[1]) - at(window[0])} rx={6} fill={color.mint} opacity={0.14} /> : null}
          {selected !== undefined ? (
            <Rect x={cx(selected) - step / 2 + 1} y={0} width={step - 2} height={height} rx={8} fill={color.raised} />
          ) : null}
          {nights.map((n, i) => (
            <Rect
              key={n.id}
              x={cx(i) - 4}
              y={pos(n.start, n.offset)}
              width={8}
              height={Math.max(4, pos(n.end, n.offset) - pos(n.start, n.offset))}
              rx={4}
              fill={selected === i ? color.ink3 : color.raised}
              opacity={faded(i)}
            />
          ))}
          {nights.map((n, i) => [
            <Circle key={`${n.id}s`} cx={cx(i)} cy={pos(n.start, n.offset)} r={selected === i ? 5.5 : 4} fill={color.mint} opacity={faded(i)} />,
            <Circle key={`${n.id}e`} cx={cx(i)} cy={pos(n.end, n.offset)} r={selected === i ? 5.5 : 4} fill={color.wake} opacity={faded(i)} />,
          ])}
        </Svg>
      </Scrub>
    </View>
  );
}

/** A line through nightly values with a dot on the latest, or a cursor on the selected night. */
export function LineChart({
  values,
  width,
  height = 64,
  tint,
  selected,
  onSelect,
}: {
  values: (number | undefined)[];
  width: number;
  height?: number;
  tint: string;
} & Selectable) {
  const known = values.flatMap((v, i) => (v === undefined ? [] : [{ i, v }]));
  if (known.length < 2) return <View style={{ height }} />;
  const min = Math.min(...known.map((p) => p.v));
  const max = Math.max(...known.map((p) => p.v));
  const pad = (max - min) * 0.15 || 1;
  const x = (i: number) => (i / (values.length - 1)) * (width - 8) + 4;
  const y = (v: number) => height - 6 - ((v - min + pad) / (max - min + 2 * pad)) * (height - 12);
  const line = smooth(known.map((p) => [x(p.i), y(p.v)]));
  const area = `${line} L${x(known[known.length - 1].i)},${height} L${x(known[0].i)},${height} Z`;
  const dot = selected ?? known[known.length - 1].i;
  const id = `fill-${tint.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <Scrub count={values.length} onIndex={onSelect}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tint} stopOpacity={0.28} />
            <Stop offset="1" stopColor={tint} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={area} fill={`url(#${id})`} />
        {selected !== undefined ? <Line x1={x(selected)} x2={x(selected)} y1={0} y2={height} stroke={color.ink3} strokeWidth={1} /> : null}
        <Path d={line} fill="none" stroke={tint} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" opacity={selected === undefined ? 1 : 0.6} />
        {values[dot] !== undefined ? <Circle cx={x(dot)} cy={y(values[dot]!)} r={4.5} fill={tint} stroke={color.surface} strokeWidth={2} /> : null}
      </Svg>
    </Scrub>
  );
}

/** A smooth path through points that never overshoots them (monotone cubic), so no value looks higher than it was. */
export function smooth(points: number[][]) {
  if (points.length < 3) return `M${points.map((p) => p.join(',')).join(' L')}`;
  const n = points.length;
  const slope = (a: number[], b: number[]) => (b[1] - a[1]) / (b[0] - a[0] || 1);
  const d = points.map((p, i) => {
    if (i === 0) return slope(p, points[1]);
    if (i === n - 1) return slope(points[n - 2], p);
    const a = slope(points[i - 1], p);
    const b = slope(p, points[i + 1]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let path = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < n; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const h = (x1 - x0) / 3;
    path += ` C${x0 + h},${y0 + d[i - 1] * h} ${x1 - h},${y1 - d[i] * h} ${x1},${y1}`;
  }
  return path;
}

/** Heart rate through one night, with a cursor on the selected sample. */
export function HeartCurve({
  points,
  night,
  width,
  height = 120,
  selected,
  onSelect,
}: {
  points: Point[];
  night: Night;
  width: number;
  height?: number;
} & Selectable) {
  if (points.length < 2) return null;
  const vs = points.map((p) => p.value);
  const min = Math.min(...vs) - 3;
  const max = Math.max(...vs) + 3;
  const x = (t: number) => ((t - night.start) / (night.end - night.start)) * width;
  const y = (v: number) => height - ((v - min) / (max - min)) * height;
  const p = selected !== undefined ? points[selected] : undefined;
  return (
    <View style={{ gap: 6 }}>
      <Scrub count={points.length} onIndex={onSelect}>
        <Svg width={width} height={height}>
          {p ? <Line x1={x(p.time)} x2={x(p.time)} y1={0} y2={height} stroke={color.ink3} strokeWidth={1} /> : null}
          <Path d={smooth(points.map((q) => [x(q.time), y(q.value)]))} fill="none" stroke={color.wake} strokeWidth={2} strokeLinejoin="round" />
          {p ? <Circle cx={x(p.time)} cy={y(p.value)} r={5} fill={color.wake} stroke={color.surface} strokeWidth={2} /> : null}
        </Svg>
      </Scrub>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: font.strong, fontSize: 12, color: color.ink3 }}>{time(night.start, night.offset)}</Text>
        <Text style={{ fontFamily: font.strong, fontSize: 12, color: color.ink3 }}>{time(night.end, night.offset)}</Text>
      </View>
    </View>
  );
}
