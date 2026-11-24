import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { day, time } from '@/health/night';
import type { Point } from '@/health/types';
import { findSession, heartSamples, useHealth } from '@/health/use-health';
import { Heading } from '@/ui/cards';
import { HeartCurve } from '@/ui/charts';
import { SleepClock } from '@/ui/sleep-clock';
import { Hypnogram } from '@/ui/stages';
import { explain, Stat, thousands } from '@/ui/stat';
import { markSeen } from '@/onboarding';
import { color } from '@/ui/theme';
import { VitalsGroup } from '@/ui/vitals';

export default function NightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const health = useHealth();
  useEffect(() => markSeen('night'), []);
  const night = findSession(health, id);
  const { width } = useWindowDimensions();
  const [heart, setHeart] = useState<Point[]>([]);
  const [heartAt, setHeartAt] = useState<number>();

  const start = night?.start;
  const end = night?.end;
  useEffect(() => {
    if (start !== undefined && end !== undefined) heartSamples(start, end).then(setHeart, () => setHeart([]));
  }, [start, end]);

  if (!night) return <View className="flex-1 bg-night" />;
  const sample = heartAt !== undefined ? heart[heartAt] : undefined;

  return (
    <ScrollView className="flex-1 bg-night" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-8 px-4 pb-16 pt-2">
      <Stack.Screen
        options={{
          title: day(night.end, night.offset),
          headerRight: () => (
            <Link href={`/edit/${night.id}`} asChild>
              <Pressable hitSlop={10} className="px-1 active:opacity-60">
                <Text className="font-ui-strong text-[17px] text-brand-light">Edit</Text>
              </Pressable>
            </Link>
          ),
        }}
      />
      <View className="items-center">
        <SleepClock night={night} size={Math.min(width - 48, 320)} />
      </View>
      <View className="flex-row flex-wrap justify-center gap-x-6 gap-y-2">
        <Stat icon="heart" value={night.hr ? `${night.hr.avg}` : undefined} unit="bpm" tint={color.wake} href={explain('hr', night.id)} />
        <Stat icon="hrv" value={night.hrv} unit="ms" tint={color.mint} href={explain('hrv', night.id)} />
        <Stat icon="resting" value={night.resting} unit="bpm" tint={color.brandLight} href={explain('resting', night.id)} />
        <Stat icon="steps" value={thousands(night.steps)} tint={color.brandLight} href={explain('steps', night.id)} />
      </View>
      <View className="-mt-4 flex-row items-center justify-center gap-1.5">
        <SymbolView name={night.kind === 'nap' ? { ios: 'powersleep', android: 'snooze' } : { ios: 'applewatch', android: 'watch' }} size={13} tintColor={color.ink3} />
        <Text className="font-ui-strong text-[13px] text-ink-3">
          {night.kind === 'nap' ? 'Nap · ' : ''}
          {night.source}
          {night.edited ? ' · Edited' : ''}
        </Text>
      </View>
      <Hypnogram night={night} />
      <VitalsGroup night={night} nights={health.nights} />
      {heart.length > 1 ? (
        <View className="gap-3">
          <Heading>Heart rate</Heading>
          <View className="gap-4 rounded-[28px] bg-surface p-5" style={{ borderCurve: 'continuous' }}>
            <View className="flex-row items-baseline justify-between">
              <View className="flex-row items-baseline gap-1">
                <Text className="font-display text-[28px] text-ink tabular-nums">{Math.round(sample?.value ?? night.hr?.avg ?? 0)}</Text>
                <Text className="font-ui text-[13px] text-ink-3">bpm</Text>
              </View>
              <Text className="font-ui-strong text-[14px] text-ink-2 tabular-nums">
                {sample ? time(sample.time, night.offset) : `${Math.min(...heart.map((p) => p.value))}–${Math.max(...heart.map((p) => p.value))}`}
              </Text>
            </View>
            <HeartCurve points={heart} night={night} width={width - 32 - 40} selected={heartAt} onSelect={setHeartAt} />
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}
