import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import { duration, time, totals, type Night, type Stage } from '@/health/night';

import { Scrub } from './scrub';
import { color, stageColor } from './theme';

// Top to bottom, lightest sleep first. Sources without stages fall back to "asleep" or "in bed".
const ORDER: Stage[] = ['awake', 'rem', 'core', 'deep', 'asleep', 'inBed'];

const LABEL: Record<Stage, string> = {
  awake: 'Awake',
  rem: 'REM',
  core: process.env.EXPO_OS === 'android' ? 'Light' : 'Core',
  deep: 'Deep',
  asleep: 'Asleep',
  inBed: 'In bed',
};

/** Scrub resolution: one step per five minutes of a typical night. */
const STEPS = 100;
const LANE = 36;
const BAR = 14;

const lanesOf = (night: Night) => ORDER.filter((stage) => night.segments.some((s) => s.stage === stage));

/**
 * The night as a hypnogram: each stage on its own level, joined where you moved between them,
 * so the shape of the night (deep early, REM late, wakings) reads at a glance.
 */
function Steps({ night, width, lanes, lane, bar, current }: { night: Night; width: number; lanes: Stage[]; lane: number; bar: number; current?: Stage }) {
  const span = night.end - night.start || 1;
  const x = (t: number) => ((t - night.start) / span) * width;
  const y = (stage: Stage) => lanes.indexOf(stage) * lane + lane / 2;
  const sorted = [...night.segments].sort((a, b) => a.start - b.start);
  const dim = (stage: Stage) => (current === undefined || current === stage ? 1 : 0.3);
  return (
    <Svg width={width} height={lanes.length * lane}>
      {lanes.map((stage) => (
        <Line key={stage} x1={0} x2={width} y1={y(stage)} y2={y(stage)} stroke={color.line} strokeWidth={1} />
      ))}
      {sorted.slice(1).map((s, i) => {
        const prev = sorted[i];
        if (prev.stage === s.stage || s.start - prev.end > 10 * 60000) return null;
        return <Line key={`c${i}`} x1={x(s.start)} x2={x(s.start)} y1={y(prev.stage)} y2={y(s.stage)} stroke={color.ink3} strokeWidth={1} opacity={current ? 0.3 : 0.6} />;
      })}
      {sorted.map((s, i) => (
        <Rect
          key={i}
          x={x(s.start)}
          y={y(s.stage) - bar / 2}
          width={Math.max(2, x(s.end) - x(s.start))}
          height={bar}
          rx={Math.min(bar / 2, 4)}
          fill={stageColor[s.stage]}
          opacity={dim(s.stage)}
        />
      ))}
    </Svg>
  );
}

/** Today: the night's shape in a strip, no labels. */
export function MiniHypnogram({ night, width }: { night: Night; width: number }) {
  const lanes = lanesOf(night);
  return <Steps night={night} width={width} lanes={lanes} lane={Math.max(10, 44 / lanes.length)} bar={7} />;
}

/**
 * Night screen: the hypnogram with each stage's total beside its level and the times below.
 * Scrub to see which stage you were in at a moment: its level lights up with the time.
 */
export function Hypnogram({ night }: { night: Night }) {
  const [step, setStep] = useState<number>();
  const [width, setWidth] = useState(0);
  const sum = totals(night);
  const lanes = lanesOf(night);
  const at = step === undefined ? undefined : night.start + ((step + 0.5) / STEPS) * (night.end - night.start);
  const current = at === undefined ? undefined : night.segments.find((s) => s.start <= at && at < s.end)?.stage;

  return (
    <View className="flex-row gap-3 rounded-[28px] bg-surface p-5" style={{ borderCurve: 'continuous' }}>
      <View style={{ width: 64 }}>
        {lanes.map((stage) => (
          <View key={stage} style={{ height: LANE, justifyContent: 'center', opacity: current === undefined || current === stage ? 1 : 0.35 }}>
            <Text className="font-ui-strong text-[12px] leading-[15px] text-ink-3">{LABEL[stage]}</Text>
            <Text className="font-ui-strong text-[14px] leading-[17px] text-ink tabular-nums">
              {at !== undefined && stage === current ? time(at, night.offset) : duration(sum[stage] ?? 0)}
            </Text>
          </View>
        ))}
      </View>
      <View className="flex-1 gap-2" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width ? (
          <Scrub count={STEPS} onIndex={setStep}>
            <View>
              <Steps night={night} width={width} lanes={lanes} lane={LANE} bar={BAR} current={current} />
              {at !== undefined ? (
                <View
                  pointerEvents="none"
                  className="absolute inset-y-0 w-[1.5px] bg-ink-2"
                  style={{ left: ((at - night.start) / (night.end - night.start)) * width }}
                />
              ) : null}
            </View>
          </Scrub>
        ) : (
          <View style={{ height: lanes.length * LANE }} />
        )}
        <View className="flex-row justify-between">
          <Text className="font-ui-strong text-[12px] text-ink-3 tabular-nums">{time(night.start, night.offset)}</Text>
          <Text className="font-ui-strong text-[12px] text-ink-3 tabular-nums">{time((night.start + night.end) / 2, night.offset)}</Text>
          <Text className="font-ui-strong text-[12px] text-ink-3 tabular-nums">{time(night.end, night.offset)}</Text>
        </View>
      </View>
    </View>
  );
}
