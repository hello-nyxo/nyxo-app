import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

import { lesson } from '@/coaching';
import { average, isMetric, METRICS, normal } from '@/health/explain';
import { shortDay } from '@/health/night';
import { findSession, useHealth } from '@/health/use-health';
import { markSeen } from '@/onboarding';
import { PhotoCard } from '@/ui/cards';
import { color } from '@/ui/theme';

/** What a number means: its value, where it sits in your own normal, one sentence, and the lesson. */
export default function ExplainSheet() {
  const { metric, night: id, over } = useLocalSearchParams<{ metric: string; night?: string; over?: string }>();
  const health = useHealth();
  useEffect(() => markSeen('explain'), []);
  const { width } = useWindowDimensions();
  if (!isMetric(metric)) return null;

  const m = METRICS[metric];
  const night = (id && findSession(health, id)) || health.nights[0];
  const range = normal(metric, health.nights);
  // The number that was tapped: one night's, an average over `over` nights, or one of many nights.
  const value = !m.value ? m.summary?.(health.nights) : over ? average(metric, health.nights, Number(over)) : night && m.value(night);
  const when = !m.value ? undefined : over ? `${over} nights` : night && shortDay(night.end, night.offset);
  const read = lesson(m.lesson);

  return (
    <ScrollView className="flex-1 bg-surface" contentContainerClassName="gap-6 px-5 pb-12 pt-8">
      <View className="gap-1">
        <Text className="font-title text-[17px] text-ink-2">{m.title}</Text>
        <View className="flex-row items-baseline justify-between">
          <Text className="font-display text-[40px] leading-[46px] text-ink tabular-nums">{value !== undefined ? m.format(value) : '–'}</Text>
          {when ? <Text className="font-ui-strong text-[14px] text-ink-3">{when}</Text> : null}
        </View>
      </View>
      {range && value !== undefined ? <Normal range={range} value={value} format={m.format} width={width - 40} /> : null}
      <Text className="font-read text-[18px] leading-[28px] text-ink-2">{m.text}</Text>
      {read ? <PhotoCard href={`/coaching/${read.slug}`} cover={read.cover} title={read.title} /> : null}
    </ScrollView>
  );
}

/** Each of the last 30 nights as a dot on one line; the band is the middle half, your normal. */
function Normal({ range, value, format, width }: { range: NonNullable<ReturnType<typeof normal>>; value: number; format: (v: number) => string; width: number }) {
  const span = range.max - range.min || 1;
  const x = (v: number) => 8 + ((v - range.min) / span) * (width - 16);
  return (
    <View className="gap-2">
      <Svg width={width} height={28}>
        <Rect x={x(range.low)} y={4} width={Math.max(6, x(range.high) - x(range.low))} height={20} rx={10} fill={color.raised} />
        {range.values.map((v, i) => (
          <Circle key={i} cx={x(v.value)} cy={14} r={3} fill={color.ink3} />
        ))}
        <Circle cx={x(value)} cy={14} r={7} fill={color.brandLight} stroke={color.surface} strokeWidth={2.5} />
      </Svg>
      <View style={{ marginLeft: Math.max(0, x(range.low) - 8), width: Math.max(60, x(range.high) - x(range.low) + 16) }} className="flex-row justify-between">
        <Text className="font-ui-strong text-[13px] text-ink-3 tabular-nums">{format(range.low)}</Text>
        <Text className="font-ui-strong text-[13px] text-ink-3 tabular-nums">{format(range.high)}</Text>
      </View>
    </View>
  );
}
