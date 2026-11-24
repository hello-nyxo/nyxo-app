import { Link, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { useProgress } from '@/coaching/progress';
import { metrics, problems } from '@/coaching/recommend';
import { chronotype, KIND_NAME } from '@/health/chronotype';
import { METRICS } from '@/health/explain';
import { history, RANGES, type Range } from '@/health/history';
import { compareActivity } from '@/health/insights';
import { duration, shortDay, time } from '@/health/night';
import { useHealth } from '@/health/use-health';
import { Group, Heading } from '@/ui/cards';
import { clockHours, LineChart, ScheduleChart, SleepBars } from '@/ui/charts';
import { ComparisonView, Delta } from '@/ui/comparison';
import { effects } from '@/ui/effects';
import { Segmented } from '@/ui/segmented';
import { explain } from '@/ui/stat';
import { color, periodColor } from '@/ui/theme';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
/** The average clock time of a list of hours past 20:00. */
const averageTime = (hours: number[]) => time(new Date(2026, 0, 1, 20).getTime() + avg(hours) * 3600 * 1000);

export default function TrendsScreen() {
  const { nights, days } = useHealth();
  const progress = useProgress();
  const { width } = useWindowDimensions();
  const inner = width - 32 - 40;
  // Indexes into `recent` (oldest first) while a chart is scrubbed. Heart tiles share one.
  const [range, setRange] = useState<Range>(30);
  const [sleepAt, setSleepAt] = useState<number>();
  const [scheduleAt, setScheduleAt] = useState<number>();
  const [heartAt, setHeartAt] = useState<number>();

  if (!nights.length) return <ScrollView className="flex-1 bg-night" contentInsetAdjustmentBehavior="automatic" />;

  const sleep = history(nights, range);
  const clock = chronotype(nights);
  const picked = sleepAt !== undefined ? sleep.bars[sleepAt] : undefined;
  const shown = picked ? picked.asleep : sleep.average;
  const activity = compareActivity(nights.slice(0, 30));
  const found = effects(nights, days, progress);
  const recent = nights.slice(0, 30).reverse();
  const schedule = recent.slice(-14);
  const scheduled = scheduleAt !== undefined ? schedule[scheduleAt] : undefined;
  const heartNight = recent[heartAt ?? recent.length - 1];
  const tile = (width - 32 - 12) / 2 - 40;

  return (
    <ScrollView className="flex-1 bg-night" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-8 px-4 pb-16 pt-2">
      <Segmented
        options={RANGES}
        value={range}
        onChange={(r) => {
          setSleepAt(undefined);
          setRange(r);
        }}
      />
      <Card>
        <View className="flex-row items-end justify-between gap-3">
          <Link href={explain('asleep', picked?.nights.length === 1 ? picked.nights[0].id : sleep.nights.length)} asChild>
            <Pressable className="active:opacity-60">
              <Text className="font-display text-[44px] leading-[50px] text-ink tabular-nums">
                {shown === undefined ? '–' : duration(shown)}
              </Text>
            </Pressable>
          </Link>
          {picked ? (
            <Text className="shrink pb-2 text-right font-title text-[17px] text-ink-2" numberOfLines={1}>
              {picked.label}
            </Text>
          ) : sleep.change !== undefined ? (
            <Text className={`pb-2 font-title text-[17px] tabular-nums ${sleep.change >= 0 ? 'text-mint' : 'text-wake'}`}>
              {sleep.change >= 0 ? '+' : '−'}
              {duration(Math.abs(sleep.change))}
            </Text>
          ) : null}
        </View>
        <SleepBars bars={sleep.bars} width={inner} selected={sleepAt} onSelect={setSleepAt} />
      </Card>

      <View className="gap-3">
        <Heading>Schedule</Heading>
        <Card>
          <View className="flex-row items-baseline justify-between">
            <Text className="font-title text-[20px] text-ink tabular-nums">
              {scheduled
                ? `${time(scheduled.start, scheduled.offset)} – ${time(scheduled.end, scheduled.offset)}`
                : `${averageTime(schedule.map((n) => clockHours(n.start, n.offset)))} – ${averageTime(schedule.map((n) => clockHours(n.end, n.offset)))}`}
            </Text>
            {scheduled ? <Text className="font-ui-strong text-[14px] text-ink-2">{shortDay(scheduled.end, scheduled.offset)}</Text> : null}
          </View>
          <ScheduleChart nights={schedule} width={inner} selected={scheduleAt} onSelect={setScheduleAt} window={clock?.bedtime} />
          {clock ? (
            <Link href={explain('window')} asChild>
              <Pressable className="flex-row items-center gap-2 active:opacity-60">
                <View className="h-3 w-5 rounded-[4px] bg-[rgba(74,239,213,0.3)]" />
                <Text className="font-ui-strong text-[14px] text-ink-2">
                  {KIND_NAME[clock.kind]} · {METRICS.window.format((clock.bedtime[0] + clock.bedtime[1]) / 2)}
                </Text>
              </Pressable>
            </Link>
          ) : null}
        </Card>
      </View>

      <View className="gap-3">
        <Heading>Heart</Heading>
        <View className="flex-row gap-3">
          <Tile value={heartNight?.hr?.avg} unit="bpm" day={heartNight?.end} href={explain('hr', heartNight?.id)}>
            <LineChart values={recent.map((n) => n.hr?.avg)} width={tile} tint={color.wake} selected={heartAt} onSelect={setHeartAt} />
          </Tile>
          <Tile value={heartNight?.hrv} unit="ms HRV" day={heartNight?.end} href={explain('hrv', heartNight?.id)}>
            <LineChart values={recent.map((n) => n.hrv)} width={tile} tint={color.mint} selected={heartAt} onSelect={setHeartAt} />
          </Tile>
        </View>
      </View>

      {activity ? (
        <View className="gap-3">
          <Heading>Activity</Heading>
          <Card>
            <ComparisonView
              comparison={activity}
              tint={color.brandLight}
              on={`${(activity.median / 1000).toFixed(1)}k+ steps`}
              off={`Under ${(activity.median / 1000).toFixed(1)}k`}
            />
          </Card>
        </View>
      ) : null}

      {found.length ? (
        <View className="gap-3">
          <Heading>What changes your sleep</Heading>
          <Group>
            {found.map((e) => (
              <Link key={e.key} href={e.href} asChild>
                <Pressable className="min-h-[56px] flex-row items-center gap-3 px-4 py-3 active:opacity-60">
                  <SymbolView name={e.icon} size={20} tintColor={e.tint} />
                  <Text className="flex-1 font-ui-strong text-[16px] leading-[21px] text-ink" numberOfLines={2}>
                    {e.title}
                  </Text>
                  <Delta comparison={e.comparison} />
                </Pressable>
              </Link>
            ))}
          </Group>
        </View>
      ) : null}

      <Metrics nights={nights} />
    </ScrollView>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <View className="gap-5 rounded-[28px] bg-surface p-5" style={{ borderCurve: 'continuous' }}>
      {children}
    </View>
  );
}

function Tile({ value, unit, day, href, children }: { value?: number; unit: string; day?: number; href: Href; children: React.ReactNode }) {
  return (
    <View className="flex-1 gap-3 rounded-[28px] bg-surface p-5" style={{ borderCurve: 'continuous' }}>
      <Link href={href} asChild>
        <Pressable className="flex-row items-baseline gap-1 active:opacity-60">
          <Text className="font-display text-[28px] text-ink tabular-nums" style={{ color: value === undefined ? color.ink3 : color.ink }}>
            {value ?? '–'}
          </Text>
          <Text className="font-ui text-[13px] text-ink-3">{unit}</Text>
        </Pressable>
      </Link>
      {children}
      {day !== undefined ? <Text className="font-ui-strong text-[12px] text-ink-3">{shortDay(day)}</Text> : null}
    </View>
  );
}

/** The four things the program coaches, each with a traffic-light dot from how far it is from healthy. */
function Metrics({ nights }: { nights: Parameters<typeof metrics>[0] }) {
  const m = metrics(nights);
  if (!m) return null;
  const p = problems(nights);
  const dot = (x: number) => (x < 0.34 ? color.mint : x < 0.67 ? periodColor.morning : color.wake);
  const rows = [
    { key: 'asleep', title: 'Duration', value: duration(m.duration), problem: p.duration },
    {
      key: 'efficiency',
      title: 'Efficiency',
      value: `${Math.round(m.efficiency * 100)}%`,
      problem: p.efficiency,
    },
    {
      key: 'consistency',
      title: 'Consistency',
      value: `±${duration(m.consistency * 3600 * 1000)}`,
      problem: p.consistency,
    },
    {
      key: 'jetlag',
      title: 'Social jet lag',
      value: duration(m.jetlag * 3600 * 1000),
      problem: p.jetlag,
    },
  ];
  return (
    <View className="gap-3">
      <Heading>Coaching focus</Heading>
      <Group>
        {rows.map((r) => (
          <Link key={r.key} href={explain(r.key, 14)} asChild>
            <Pressable className="flex-row items-center gap-3 px-4 py-3.5 active:opacity-60">
              <View className="size-2.5 rounded-full" style={{ backgroundColor: dot(r.problem) }} />
              <Text className="flex-1 font-ui-strong text-[16px] text-ink">{r.title}</Text>
              <Text className="font-ui-strong text-[16px] text-ink-2 tabular-nums">{r.value}</Text>
            </Pressable>
          </Link>
        ))}
      </Group>
    </View>
  );
}
