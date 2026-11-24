import * as Haptics from 'expo-haptics';
import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { habit as findHabit, habits, week } from '@/coaching';
import { startHabit, toggleTag, useProgress } from '@/coaching/progress';
import { game } from '@/coaching/game';
import { lessonFor } from '@/coaching/focus';
import { activeDays, streak } from '@/coaching/stats';
import { duration, time, type Night } from '@/health/night';
import { connect, healthName, refresh, useHealth } from '@/health/use-health';
import { useOnboarding } from '@/onboarding';
import { today } from '@/lib/days';
import { PrimaryButton } from '@/ui/button';
import { Group, Heading, PhotoCard } from '@/ui/cards';
import { Cover } from '@/ui/cover';
import { Guide } from '@/ui/guide';
import { TAGS } from '@/ui/effects';
import { byPeriod, HabitCheck, isDoneToday, PeriodIcon } from '@/ui/habits';
import { JetLagCard } from '@/ui/jetlag';
import { SleepClock } from '@/ui/sleep-clock';
import { MiniHypnogram } from '@/ui/stages';
import { explain, Stat, thousands } from '@/ui/stat';
import { color } from '@/ui/theme';
import { UnusualVitals } from '@/ui/vitals';

export default function TodayScreen() {
  const { access, nights, naps, demo } = useHealth();
  const { goals } = useOnboarding();
  const progress = useProgress();
  const [refreshing, setRefreshing] = useState(false);

  const active = byPeriod(Object.keys(progress.habits).flatMap((slug) => findHabit(slug) ?? []));
  const pick = lessonFor(goals, nights, progress.read);
  const days = streak(activeDays(progress));
  const sleepGame = game(nights, progress);

  return (
    <ScrollView
      className="flex-1 bg-night"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-8 px-4 pb-16 pt-2"
      refreshControl={
        <RefreshControl
          tintColor={color.ink3}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await refresh();
            setRefreshing(false);
          }}
        />
      }>
      {demo ? <DemoBanner /> : null}
      <JetLagCard nights={nights} />
      {access === 'loading' ? null : nights[0] ? (
        <View className="gap-3">
          <LastNight night={nights[0]} points={sleepGame.latest} />
          <UnusualVitals night={nights[0]} nights={nights} />
          {naps
            // Naps since the afternoon before last night.
            .filter((n) => n.end > nights[0].start - 12 * 3600 * 1000)
            .map((n) => (
              <Link key={n.id} href={`/trends/${n.id}`} asChild>
                <Pressable className="flex-row items-center gap-2 px-2 active:opacity-60">
                  <SymbolView name={{ ios: 'powersleep', android: 'snooze' }} size={15} tintColor={color.brandLight} />
                  <Text className="font-ui-strong text-[15px] text-ink-2 tabular-nums">
                    {duration(n.asleep)} · {time(n.start, n.offset)}
                  </Text>
                </Pressable>
              </Link>
            ))}
        </View>
      ) : (
        <NoNight access={access} />
      )}

      <Guide progress={progress} nights={nights} />

      <View className="gap-3">
        <View className="flex-row items-center justify-between pr-1">
          <Heading>Habits</Heading>
          {days ? <Stat icon="streak" value={days} tint={color.wake} /> : null}
        </View>
        {active.length ? (
          <Group>
            {active.map((h) => (
              <HabitCheck key={h.slug} habit={h} done={isDoneToday(progress.habits[h.slug])} />
            ))}
          </Group>
        ) : (
          <Suggestions read={progress.read} />
        )}
        <Tags tagged={progress.tags} />
      </View>

      {pick ? (
        <View className="gap-3">
          <Heading>For you</Heading>
          <PhotoCard href={`/coaching/${pick.slug}`} cover={pick.cover} title={pick.title} />
        </View>
      ) : null}

    </ScrollView>
  );
}

function LastNight({ night, points }: { night: Night; points: number }) {
  const { width } = useWindowDimensions();
  return (
    <Link href={`/trends/${night.id}`} asChild>
      <Pressable className="gap-5 rounded-[28px] bg-surface p-5 active:opacity-80" style={{ borderCurve: 'continuous' }}>
        <View className="flex-row items-start justify-between">
          <View className="gap-1">
            <Text className="font-display text-[44px] leading-[50px] text-ink tabular-nums">{duration(night.asleep)}</Text>
            <Text className="font-ui text-[15px] text-ink-2 tabular-nums">
              {time(night.start, night.offset)} – {time(night.end, night.offset)}
            </Text>
          </View>
          <SleepClock night={night} size={88} bare />
        </View>
        <MiniHypnogram night={night} width={width - 32 - 40} />
        <View className="flex-row flex-wrap items-center gap-x-5 gap-y-2">
          <Stat icon="heart" value={night.hr?.avg} unit="bpm" tint={color.wake} href={explain('hr', night.id)} />
          <Stat icon="hrv" value={night.hrv} unit="ms" tint={color.mint} href={explain('hrv', night.id)} />
          <Stat icon="steps" value={thousands(night.steps)} tint={color.brandLight} href={explain('steps', night.id)} />
          {points ? (
            <View className="ml-auto flex-row items-center gap-1 rounded-full bg-raised px-2.5 py-1">
              <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome' }} size={13} tintColor={color.brandLight} />
              <Text className="font-ui-strong text-[13px] text-ink tabular-nums">+{points}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}

function NoNight({ access }: { access: string }) {
  return (
    <Cover cover={week('falling-asleep')?.cover} style={{ aspectRatio: 16 / 10, borderRadius: 28, borderCurve: 'continuous' }}>
      <View className="flex-1 justify-end gap-2 p-5">
        {access === 'needed' ? <PrimaryButton label={`Connect to ${healthName}`} onPress={() => connect().catch((e) => Alert.alert(healthName, String(e)))} /> : null}
        {access === 'unavailable' ? <Text className="font-ui-strong text-[17px] text-ink">{healthName} is unavailable</Text> : null}
        {access === 'granted' ? <Text className="font-ui-strong text-[17px] text-ink">No sleep yet</Text> : null}
      </View>
    </Cover>
  );
}

/** Before any habit: offer the habits from lessons already read, or the first ones in the program. */
function Suggestions({ read }: { read: Readonly<Record<string, string>> }) {
  const fromRead = habits.filter((h) => read[h.lesson]);
  const offer = (fromRead.length ? fromRead : habits).slice(0, 3);
  return (
    <Group>
      {offer.map((h) => (
        <View key={h.slug} className="flex-row items-center gap-3 px-4 py-3.5">
          <PeriodIcon period={h.period} />
          <Link href={`/coaching/habit/${h.slug}`} asChild>
            <Pressable className="flex-1 active:opacity-60">
              <Text className="font-ui-strong text-[16px] leading-[21px] text-ink" numberOfLines={2}>
                {h.title}
              </Text>
            </Pressable>
          </Link>
          <Pressable onPress={() => startHabit(h.slug)} hitSlop={10} className="rounded-full bg-brand px-3.5 py-1.5 active:opacity-70">
            <Text className="font-title text-[14px] text-on-brand">Start</Text>
          </Pressable>
        </View>
      ))}
    </Group>
  );
}

/** One tap each for what Health can't see. Tags count for tonight. */
function Tags({ tagged }: { tagged: Readonly<Record<string, readonly string[]>> }) {
  const day = today();
  return (
    <View className="flex-row flex-wrap gap-2">
      {TAGS.map((t) => {
        const on = tagged[t.key]?.includes(day);
        return (
          <Pressable
            key={t.key}
            onPress={() => {
              if (process.env.EXPO_OS === 'ios') Haptics.selectionAsync();
              toggleTag(t.key);
            }}
            className="flex-row items-center gap-1.5 rounded-full px-3.5 py-2 active:opacity-70"
            style={{ backgroundColor: on ? t.tint : color.surface }}>
            <SymbolView name={t.icon} size={14} tintColor={on ? color.night : t.tint} />
            <Text className="font-ui-strong text-[14px]" style={{ color: on ? color.night : color.ink2 }}>
              {t.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** While sample nights are showing: say so, and offer the real thing. */
function DemoBanner() {
  return (
    <View className="flex-row items-center gap-3 rounded-[24px] bg-raised px-4 py-3" style={{ borderCurve: 'continuous' }}>
      <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome' }} size={18} tintColor={color.brandLight} />
      <Text className="flex-1 font-ui-strong text-[15px] leading-[20px] text-ink">Sample nights</Text>
      <Pressable onPress={() => connect().catch((e) => Alert.alert(healthName, String(e)))} hitSlop={8} className="active:opacity-60">
        <Text className="font-ui-strong text-[15px] text-brand-light">Connect {healthName}</Text>
      </Pressable>
    </View>
  );
}
