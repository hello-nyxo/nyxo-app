import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { game, POINTS, type Badge } from '@/coaching/game';
import { useProgress } from '@/coaching/progress';
import { atHour, chronotype, KIND_NAME } from '@/health/chronotype';
import { METRICS } from '@/health/explain';
import { time } from '@/health/night';
import type { Source } from '@/health/sources';
import { healthName, manageHealth, useHealth } from '@/health/use-health';
import { resetOnboarding } from '@/onboarding';
import { pickAvatar, removeAvatar, setName, useProfile } from '@/profile';
import { setClock, useSettings, type Settings } from '@/settings';
import { Avatar } from '@/ui/avatar';
import { PrimaryButton } from '@/ui/button';
import { Group, Heading } from '@/ui/cards';
import { askForReport } from '@/ui/report';
import { SampleButton } from '@/ui/sample-button';
import { Segmented } from '@/ui/segmented';
import { explain } from '@/ui/stat';
import { color } from '@/ui/theme';

type Icon = SymbolViewProps['name'];
const phone = process.env.EXPO_OS === 'ios' ? 'iPhone' : 'phone';
const CLOCKS: { value: Settings['clock']; label: string }[] = [
  { value: 'system', label: 'Automatic' },
  { value: '12', label: '12-hour' },
  { value: '24', label: '24-hour' },
];

/** You: photo and name, your sleep level and badges, then where the data comes from and the rest. */
export default function ProfileSheet() {
  const profile = useProfile();
  const health = useHealth();
  const g = game(health.nights, useProgress());
  const clock = chronotype(health.nights);
  const [name, setDraft] = useState(profile.name ?? '');
  const settings = useSettings();

  const photo = () =>
    profile.avatar
      ? Alert.alert('Profile photo', undefined, [
          { text: 'Choose photo', onPress: pickAvatar },
          { text: 'Remove photo', style: 'destructive', onPress: removeAvatar },
          { text: 'Cancel', style: 'cancel' },
        ])
      : pickAvatar();

  return (
    <ScrollView className="flex-1 bg-night" contentContainerClassName="gap-8 px-4 pb-16 pt-10" keyboardShouldPersistTaps="handled">
      <View className="items-center gap-3">
        <Pressable onPress={photo} accessibilityLabel="Profile photo" className="active:opacity-70">
          <Avatar profile={profile} size={96} />
        </Pressable>
        <TextInput
          value={name}
          onChangeText={setDraft}
          onEndEditing={() => setName(name)}
          placeholder="Your name"
          placeholderTextColor={color.ink3}
          returnKeyType="done"
          className="min-w-[200px] text-center font-title text-[24px] text-ink"
        />
      </View>

      <Level g={g} />
      <Badges badges={g.badges} />

      <View className="gap-3">
        <Heading>Points</Heading>
        <Group>
          <Row icon={{ ios: 'moon.zzz.fill', android: 'bedtime' }} label="Each night" value={`+${POINTS.night}`} />
          <Row icon={{ ios: 'clock.badge.checkmark.fill', android: 'schedule' }} label="7 hours or more" value={`+${POINTS.goal}`} />
          <Row icon={{ ios: 'metronome.fill', android: 'av_timer' }} label="Bed within 45 min of usual" value={`+${POINTS.steady}`} />
          <Row icon={{ ios: 'checkmark.circle.fill', android: 'check_circle' }} label="A habit done" value={`+${POINTS.habit}`} />
          <Row icon={{ ios: 'book.pages.fill', android: 'menu_book' }} label="A lesson read" value={`+${POINTS.lesson}`} />
          <Row icon={{ ios: 'checkmark.seal.fill', android: 'verified' }} label="A quiz passed" value={`+${POINTS.quiz}`} />
        </Group>
      </View>

      <View className="gap-3">
        <Heading>Data sources</Heading>
        <Group>
          {health.sources.map((s) => (
            <SourceRow key={s.name} source={s} />
          ))}
          <Row icon={{ ios: 'heart.text.square.fill', android: 'health_and_safety' }} label={`Open ${healthName}`} tint={color.brandLight} onPress={manageHealth} />
        </Group>
        <Note>
          When more than one records the same night, Nyxo uses the one with sleep stages and the most detail. Heart rate, HRV, activity and vitals come from everything that
          writes them to {healthName}. Nyxo never changes {healthName}; your edits stay in Nyxo.
        </Note>
      </View>

      <View className="gap-3">
        <Heading>Your clock</Heading>
        <Group>
          <View className="min-h-[56px] flex-row items-center gap-3 px-4 py-2">
            <View className="w-12 items-center">
              <SymbolView name={{ ios: 'clock.fill', android: 'schedule' }} size={19} tintColor={color.brandLight} />
            </View>
            <View className="flex-1">
              <Segmented options={CLOCKS} value={settings.clock} onChange={setClock} />
            </View>
          </View>
          {clock ? (
            <Row icon={{ ios: 'sunrise.fill', android: 'wb_twilight' }} label="Chronotype" value={KIND_NAME[clock.kind]} href={explain('window')} />
          ) : null}
          {clock ? (
            <Row icon={{ ios: 'bed.double.fill', android: 'hotel' }} label="Bedtime window" value={METRICS.window.format((clock.bedtime[0] + clock.bedtime[1]) / 2)} href={explain('window')} />
          ) : null}
          {clock ? <Row icon={{ ios: 'calendar.day.timeline.left', android: 'event' }} label="New day starts" value={time(atHour(clock.midsleep))} /> : null}
        </Group>
        {clock ? <Note>From when you sleep on free days. Habits you tick before a new day starts count for the day before.</Note> : null}
      </View>

      <View className="gap-3">
        <Group>
          {health.nights.length ? (
            <Row icon={{ ios: 'doc.richtext.fill', android: 'description' }} label="Sleep report for a doctor" tint={color.brandLight} onPress={() => askForReport(health.nights, health.naps)} />
          ) : null}
          <Row icon={{ ios: 'lock.fill', android: 'lock' }} label="Private" value={`On this ${phone}`} />
        </Group>
        <Note>Your sleep, profile and progress stay on this {phone}. Nyxo has no account and no server.</Note>
      </View>

      {__DEV__ ? (
        <View className="gap-1">
          <SampleButton />
          <PrimaryButton label="Show onboarding again" quiet onPress={resetOnboarding} />
        </View>
      ) : null}

      <Pressable onPress={() => Linking.openURL('https://nyxo.app')} className="items-center active:opacity-60">
        <Text className="font-ui-strong text-[13px] text-ink-3">
          Nyxo {Constants.expoConfig?.version} · nyxo.app
        </Text>
      </Pressable>
    </ScrollView>
  );
}

/** Level as a phase of the moon, points to the next one, and the streak. */
function Level({ g }: { g: ReturnType<typeof game> }) {
  const share = (g.points - g.from) / Math.max(1, g.to - g.from);
  return (
    <View className="gap-4 rounded-[28px] bg-surface p-5" style={{ borderCurve: 'continuous' }}>
      <View className="flex-row items-center gap-4">
        <SymbolView name={{ ios: g.phase.ios, android: 'bedtime' } as Icon} size={52} tintColor={color.ink} />
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-[28px] leading-[34px] text-ink">Level {g.level}</Text>
          <Text className="font-ui-strong text-[15px] text-ink-2">{g.phase.name}</Text>
        </View>
        <View className="items-end gap-0.5">
          <View className="flex-row items-center gap-1.5">
            <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department' }} size={18} tintColor={color.wake} />
            <Text className="font-display text-[24px] text-ink tabular-nums">{g.streak}</Text>
          </View>
          <Text className="font-ui-strong text-[12px] text-ink-3">best {g.best}</Text>
        </View>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-raised">
        <View className="h-2 rounded-full bg-brand-light" style={{ width: `${Math.round(share * 100)}%` }} />
      </View>
      <View className="flex-row justify-between">
        <Text className="font-ui-strong text-[13px] text-ink-2 tabular-nums">{g.points} points</Text>
        <Text className="font-ui-strong text-[13px] text-ink-3 tabular-nums">
          {g.to - g.points} to level {g.level + 1}
        </Text>
      </View>
    </View>
  );
}

/** Earned badges lit; the rest dim with how far along they are. */
function Badges({ badges }: { badges: Badge[] }) {
  const { width } = useWindowDimensions();
  const size = (width - 32 - 24) / 3;
  return (
    <View className="gap-3">
      <Heading>Badges</Heading>
      <View className="flex-row flex-wrap gap-3">
        {badges.map((b) => (
          <View key={b.key} style={{ width: size, borderCurve: 'continuous' }} className="items-center gap-2 rounded-[24px] bg-surface px-2 py-4">
            <View className="size-12 items-center justify-center rounded-full" style={{ backgroundColor: b.done ? color.brand : color.raised }}>
              <SymbolView name={{ ios: b.icon, android: 'star' } as Icon} size={22} tintColor={b.done ? color.onBrand : color.ink3} />
            </View>
            <Text className={`text-center font-ui-strong text-[12px] leading-[16px] ${b.done ? 'text-ink' : 'text-ink-3'}`} numberOfLines={2}>
              {b.title}
            </Text>
            {b.done ? null : (
              <Text className="font-ui-strong text-[11px] text-ink-3 tabular-nums">
                {b.count}/{b.target}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

function SourceRow({ source }: { source: Source }) {
  const icon: Icon = /watch/i.test(source.name)
    ? { ios: 'applewatch', android: 'watch' }
    : /iphone|phone/i.test(source.name)
      ? { ios: 'iphone', android: 'smartphone' }
      : { ios: 'app.badge.fill', android: 'apps' };
  const since = new Date(source.first).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  return (
    <View className="min-h-[60px] flex-row items-center gap-3 px-4 py-2.5">
      <View className="w-12 items-center">
        <SymbolView name={icon} size={20} tintColor={color.brandLight} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-ui-strong text-[16px] text-ink">{source.name}</Text>
        <Text className="font-ui text-[13px] text-ink-3">
          {source.stages ? 'Sleep stages' : 'Time asleep'} · since {since}
        </Text>
      </View>
      <Text className="font-ui-strong text-[15px] text-ink-2 tabular-nums">{source.used} nights</Text>
    </View>
  );
}

function Row({ icon, label, value, tint = color.ink2, href, onPress }: { icon: Icon; label: string; value?: string; tint?: string; href?: ReturnType<typeof explain>; onPress?: () => void }) {
  const body = (
    <Pressable onPress={onPress} disabled={!onPress && !href} className="min-h-[52px] flex-row items-center gap-3 px-4 active:opacity-60">
      <View className="w-12 items-center">
        <SymbolView name={icon} size={19} tintColor={tint === color.ink2 ? color.brandLight : tint} />
      </View>
      <Text className="flex-1 font-ui-strong text-[16px]" style={{ color: onPress ? tint : color.ink }}>
        {label}
      </Text>
      {value ? <Text className="font-ui-strong text-[16px] text-ink-2 tabular-nums">{value}</Text> : null}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {body}
    </Link>
  ) : (
    body
  );
}

function Note({ children }: { children: ReactNode }) {
  return <Text className="px-4 font-ui text-[13px] leading-[18px] text-ink-3">{children}</Text>;
}
