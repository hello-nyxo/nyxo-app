import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { lesson as findLesson, week } from '@/coaching';
import { GOALS, habitsFor, lessonFor, suggestGoal, type GoalKey } from '@/coaching/focus';
import { startHabit, useProgress } from '@/coaching/progress';
import { metrics } from '@/coaching/recommend';
import { chronotype, KIND_NAME } from '@/health/chronotype';
import { METRICS } from '@/health/explain';
import { duration } from '@/health/night';
import { connect, enterDemo, healthName, useHealth } from '@/health/use-health';
import { BEAT, EASE } from '@/lib/motion';
import { finishOnboarding, setGoals, useOnboarding } from '@/onboarding';
import { pickAvatar, setName, useProfile } from '@/profile';
import { Avatar } from '@/ui/avatar';
import { PrimaryButton } from '@/ui/button';
import { Group } from '@/ui/cards';
import { Cover } from '@/ui/cover';
import { PeriodIcon } from '@/ui/habits';
import { MoonArt } from '@/ui/moon-art';
import { SleepClock } from '@/ui/sleep-clock';
import { color } from '@/ui/theme';

type Icon = SymbolViewProps['name'];
type Phase = 'welcome' | 'connect' | 'reveal' | 'focus' | 'habit' | 'you' | 'ready';
const PHASES: Phase[] = ['welcome', 'connect', 'reveal', 'focus', 'habit', 'you', 'ready'];
const phone = process.env.EXPO_OS === 'ios' ? 'iPhone' : 'phone';

/** Fades up into place; under reduced motion it only fades. */
const rise = (i = 0) => FadeInDown.duration(420).delay(i * BEAT).easing(EASE.out).reduceMotion(ReduceMotion.System);

/**
 * First run: what Nyxo is for, your nights read back to you, what you want to work on, a first
 * habit, and the lesson to start with. Every step after the first can be gone back from.
 */
export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const health = useHealth();
  const [phase, setPhase] = useState<Phase>('welcome');
  // Goals live in the onboarding store from the first tap, so every later step reads the same ones.
  const stored = useOnboarding().goals;
  const [touched, setTouched] = useState(false);
  const index = PHASES.indexOf(phase);
  const go = (to: Phase) => setPhase(to);
  const back = () => index > 0 && setPhase(PHASES[index - 1]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index === 0) return false;
      setPhase(PHASES[index - 1]);
      return true;
    });
    return () => sub.remove();
  }, [index]);

  // Your nights decide the suggestion; it's picked for you until you pick yourself.
  const suggested = suggestGoal(health.nights);
  const chosen = touched || stored.length ? stored : [suggested];

  return (
    <View className="flex-1 bg-night">
      {index > 0 ? (
        <View className="absolute inset-x-0 z-10 flex-row items-center px-4" style={{ top: insets.top + 6, height: 44 }}>
          <Pressable onPress={back} hitSlop={12} accessibilityLabel="Back" className="size-11 items-center justify-center rounded-full bg-surface active:opacity-60">
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back' }} size={18} tintColor={color.ink} />
          </Pressable>
          <View className="flex-1 flex-row justify-center gap-1.5 pr-11">
            {PHASES.slice(1).map((p, i) => (
              <View key={p} className="h-1.5 rounded-full" style={{ width: i + 1 === index ? 18 : 6, backgroundColor: i + 1 <= index ? color.brandLight : color.raised }} />
            ))}
          </View>
        </View>
      ) : null}
      <Animated.View key={phase} entering={FadeIn.duration(260)} exiting={FadeOut.duration(140)} style={{ flex: 1 }}>
        {phase === 'welcome' ? <Welcome onNext={() => go('connect')} /> : null}
        {phase === 'connect' ? <Connect access={health.access} onNext={() => go('reveal')} /> : null}
        {phase === 'reveal' ? <Reveal onNext={() => go('focus')} /> : null}
        {phase === 'focus' ? (
          <Focus
            chosen={chosen}
            suggested={health.nights.length >= 3 ? suggested : undefined}
            onChange={(next) => {
              setTouched(true);
              setGoals(next);
            }}
            onNext={() => {
              setGoals(chosen);
              go('habit');
            }}
          />
        ) : null}
        {phase === 'habit' ? <FirstHabit goals={chosen} onNext={() => go('you')} /> : null}
        {phase === 'you' ? <You onNext={() => go('ready')} /> : null}
        {phase === 'ready' ? <Ready goals={chosen} /> : null}
      </Animated.View>
    </View>
  );
}

/** A step: title and body at the top, content in the middle, the actions docked at the bottom. */
function Step({ title, body, children, actions, top = true }: { title: string; body?: string; children?: ReactNode; actions: ReactNode; top?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    // The actions ride above the keyboard, so a text field never hides the way on.
    <KeyboardAvoidingView className="flex-1" behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
      <ScrollView className="flex-1" contentContainerClassName="gap-7 px-5 pb-8" contentContainerStyle={{ paddingTop: top ? insets.top + 72 : 0 }} keyboardShouldPersistTaps="handled">
        <Appear i={0} className="gap-2">
          <Text className="font-display text-[34px] leading-[40px] text-ink">{title}</Text>
          {body ? <Text className="font-ui text-[17px] leading-[24px] text-ink-2">{body}</Text> : null}
        </Appear>
        {children}
      </ScrollView>
      <View className="gap-2 px-5 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        {actions}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Rises into place `i` beats after the step appears. Classes go on the inner view: Animated views don't take them. */
function Appear({ i = 0, className, children }: { i?: number; className?: string; children: ReactNode }) {
  return (
    <Animated.View entering={rise(i)}>
      <View className={className}>{children}</View>
    </Animated.View>
  );
}

function Feature({ icon, title, body, i }: { icon: Icon; title: string; body: string; i: number }) {
  return (
    <Appear i={i} className="flex-row gap-4">
      <View className="size-11 items-center justify-center rounded-2xl bg-raised" style={{ borderCurve: 'continuous' }}>
        <SymbolView name={icon} size={20} tintColor={color.brandLight} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-title text-[17px] text-ink">{title}</Text>
        <Text className="font-ui text-[15px] leading-[21px] text-ink-2">{body}</Text>
      </View>
    </Appear>
  );
}

function Welcome({ onNext }: { onNext: () => void }) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1">
      <View className="items-center justify-end" style={{ height: height * 0.46, paddingTop: insets.top }}>
        <MoonArt size={Math.min(width, height * 0.4)} />
      </View>
      <View className="px-5">
        <Appear>
          <Text className="font-display text-[44px] leading-[50px] text-ink">Nyxo</Text>
        </Appear>
      </View>
      <View className="flex-1 justify-between px-5 pt-6" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="gap-6">
          <Feature i={1} icon={{ ios: 'book.pages.fill', android: 'menu_book' }} title="Learn how sleep works" body="A five-week program by sleep researchers, a few minutes a day." />
          <Feature i={2} icon={{ ios: 'moon.zzz.fill', android: 'bedtime' }} title="See your own nights" body={`From ${healthName}, every number explained.`} />
          <Feature i={3} icon={{ ios: 'checkmark.circle.fill', android: 'check_circle' }} title="Build habits that help" body="Small changes, and what each one does for your sleep." />
        </View>
        <Appear i={4} className="gap-3">
          <PrimaryButton label="Get started" onPress={onNext} />
          <Text className="text-center font-ui-strong text-[13px] text-ink-3">By Perttu Lähteenlahti</Text>
        </Appear>
      </View>
    </View>
  );
}

function Connect({ access, onNext }: { access: string; onNext: () => void }) {
  const [busy, setBusy] = useState(false);
  const granted = access === 'granted';
  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
      onNext();
    } catch (e) {
      Alert.alert(healthName, String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Step
      title={`Your nights, from ${healthName}`}
      body={granted ? `Already connected.` : `Nyxo reads what your watch, ring or phone records. It never changes or shares it.`}
      actions={
        <>
          {access === 'unavailable' ? null : (
            <PrimaryButton label={granted ? 'Continue' : busy ? 'Connecting…' : `Connect ${healthName}`} onPress={() => (granted ? onNext() : run(connect))} />
          )}
          {granted ? null : <PrimaryButton label="Look around first" quiet onPress={() => run(enterDemo)} />}
        </>
      }>
      <Appear i={1}>
        <Group>
          <Row icon={{ ios: 'moon.zzz.fill', android: 'bedtime' }} title="Sleep" body="Stages, times and naps" />
          <Row icon={{ ios: 'heart.fill', android: 'favorite' }} title="Heart" body="Heart rate and HRV while you sleep" />
          <Row icon={{ ios: 'figure.walk', android: 'directions_walk' }} title="Your day" body="Steps, workouts, daylight, caffeine" />
          <Row icon={{ ios: 'lungs.fill', android: 'air' }} title="Vitals" body="Breathing, blood oxygen, temperature" />
        </Group>
      </Appear>
      <Appear i={2} className="flex-row items-center gap-2 px-1">
        <SymbolView name={{ ios: 'lock.fill', android: 'lock' }} size={14} tintColor={color.ink3} />
        <Text className="flex-1 font-ui text-[14px] text-ink-3">Stays on this {phone}. No account, no server.</Text>
      </Appear>
    </Step>
  );
}

const READING = ['your nights', 'heart rate', 'your days', 'vitals'];

/** Your nights read back to you: a moment of "reading", then last night and what stands out. */
function Reveal({ onNext }: { onNext: () => void }) {
  const { nights, sources, demo } = useHealth();
  const { width } = useWindowDimensions();
  const [tick, setTick] = useState(0);
  const settled = tick >= READING.length;
  useEffect(() => {
    if (settled) return;
    const id = setTimeout(() => setTick((t) => t + 1), 450);
    return () => clearTimeout(id);
  }, [tick, settled]);

  if (!settled) {
    return (
      <View className="flex-1 items-center justify-center gap-5">
        <SymbolView name={{ ios: 'moon.stars.fill', android: 'bedtime' }} size={56} tintColor={color.brandLight} animationSpec={{ effect: { type: 'pulse' }, repeating: true }} />
        <Animated.View key={tick} entering={FadeIn.duration(200)}>
          <Text className="font-ui-strong text-[17px] text-ink-2">Reading {READING[tick]}…</Text>
        </Animated.View>
      </View>
    );
  }

  const last = nights[0];
  if (!last) {
    return (
      <Step
        title="No nights yet"
        body={`Wear your watch or ring to bed, or add sleep in ${healthName}. Nyxo picks it up on its own; until then, the program and habits are all here.`}
        actions={<PrimaryButton label="Continue" onPress={onNext} />}
      />
    );
  }

  const recent = nights.slice(0, 30);
  const m = metrics(nights);
  const clock = chronotype(nights);
  const top = sources[0];
  return (
    <Step
      title={demo ? 'These are sample nights' : 'Here are your nights'}
      body={`${recent.length} nights, ${duration(recent.reduce((s, n) => s + n.asleep, 0) / recent.length)} asleep on average.`}
      actions={
        <Appear i={2}>
          <PrimaryButton label="Continue" onPress={onNext} />
        </Appear>
      }>
      <Appear i={1} className="items-center">
        <SleepClock night={last} size={Math.min(width - 80, 260)} />
      </Appear>
      <Appear i={3}>
        <Group>
          {clock ? <Row icon={{ ios: 'sunrise.fill', android: 'wb_twilight' }} title={KIND_NAME[clock.kind]} body={`Easiest bedtime ${METRICS.window.format((clock.bedtime[0] + clock.bedtime[1]) / 2)}`} /> : null}
          {m ? <Row icon={{ ios: 'metronome.fill', android: 'av_timer' }} title="Bedtime" body={`Moves ${METRICS.consistency.format(m.consistency)} from night to night`} /> : null}
          {top && !demo ? <Row icon={{ ios: 'applewatch', android: 'watch' }} title={top.name} body={`${top.used} nights${sources.length > 1 ? `, and ${sources.length - 1} more source${sources.length > 2 ? 's' : ''}` : ''}`} /> : null}
        </Group>
      </Appear>
    </Step>
  );
}

function Focus({ chosen, suggested, onChange, onNext }: { chosen: GoalKey[]; suggested?: GoalKey; onChange: (g: GoalKey[]) => void; onNext: () => void }) {
  const toggle = (key: GoalKey) => onChange(chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key]);
  return (
    <Step title="What would you like to work on?" body="Pick any. Lessons and habits start from here." actions={<PrimaryButton label="Continue" onPress={onNext} />}>
      <Appear i={1}>
        <Group>
          {GOALS.map((g) => {
            const on = chosen.includes(g.key);
            return (
              <Pressable key={g.key} onPress={() => toggle(g.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} className="min-h-[60px] flex-row items-center gap-3 px-4 active:opacity-70">
                <View className="w-10 items-center">
                  <SymbolView name={g.icon} size={20} tintColor={color.brandLight} />
                </View>
                <View className="flex-1 flex-row flex-wrap items-center gap-2">
                  <Text className="font-ui-strong text-[17px] text-ink">{g.title}</Text>
                  {g.key === suggested ? (
                    <View className="rounded-full bg-raised px-2 py-0.5">
                      <Text className="font-ui-strong text-[12px] text-brand-light">From your nights</Text>
                    </View>
                  ) : null}
                </View>
                <SymbolView
                  name={on ? { ios: 'checkmark.circle.fill', android: 'check_circle' } : { ios: 'circle', android: 'radio_button_unchecked' }}
                  size={24}
                  tintColor={on ? color.brandLight : color.ink3}
                />
              </Pressable>
            );
          })}
        </Group>
      </Appear>
    </Step>
  );
}

const PERIOD = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' } as const;

function FirstHabit({ goals, onNext }: { goals: GoalKey[]; onNext: () => void }) {
  const progress = useProgress();
  const offer = habitsFor(goals);
  const [picked, pick] = useState<string | undefined>(() => offer.find((h) => progress.habits[h.slug])?.slug);
  return (
    <Step
      title="Pick a first habit"
      body="One small thing to try today. Nyxo shows what it does for your sleep."
      actions={
        <>
          <PrimaryButton
            label={picked ? 'Start this habit' : 'Continue'}
            onPress={() => {
              if (picked) startHabit(picked);
              onNext();
            }}
          />
          {picked ? <PrimaryButton label="Not now" quiet onPress={onNext} /> : null}
        </>
      }>
      <View className="gap-3">
        {offer.map((h, i) => {
          const on = picked === h.slug;
          const intro = findLesson(h.lesson);
          return (
            <Appear key={h.slug} i={i + 1}>
              <Pressable
                onPress={() => pick(on ? undefined : h.slug)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                className="gap-2 rounded-[24px] bg-surface p-4 active:opacity-80"
                style={{ borderCurve: 'continuous', borderWidth: 2, borderColor: on ? color.brandLight : 'transparent' }}>
                <View className="flex-row items-center gap-3">
                  <PeriodIcon period={h.period} />
                  <Text className="flex-1 font-title text-[17px] leading-[22px] text-ink">{h.title}</Text>
                  <SymbolView
                    name={on ? { ios: 'checkmark.circle.fill', android: 'check_circle' } : { ios: 'circle', android: 'radio_button_unchecked' }}
                    size={24}
                    tintColor={on ? color.brandLight : color.ink3}
                  />
                </View>
                <Text className="font-ui text-[14px] text-ink-3">
                  {PERIOD[h.period]}
                  {intro ? ` · from “${intro.title}”` : ''}
                </Text>
              </Pressable>
            </Appear>
          );
        })}
      </View>
    </Step>
  );
}

function You({ onNext }: { onNext: () => void }) {
  const profile = useProfile();
  const [name, setDraft] = useState(profile.name ?? '');
  const done = () => {
    setName(name);
    onNext();
  };
  return (
    <Step
      title="What should we call you?"
      body="For your profile, on this phone only."
      actions={
        <PrimaryButton label={name.trim() ? 'Continue' : 'Skip'} onPress={done} />
      }>
      <Appear i={1} className="items-center gap-5">
        <Pressable onPress={pickAvatar} accessibilityLabel="Add a photo" className="active:opacity-70">
          <Avatar profile={{ ...profile, name: name || undefined }} size={112} />
          <View className="absolute bottom-0 right-0 size-9 items-center justify-center rounded-full bg-brand" style={{ borderWidth: 3, borderColor: color.night }}>
            <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera' }} size={15} tintColor={color.onBrand} />
          </View>
        </Pressable>
        <TextInput
          value={name}
          onChangeText={setDraft}
          placeholder="Your name"
          placeholderTextColor={color.ink3}
          returnKeyType="done"
          onSubmitEditing={done}
          autoCapitalize="words"
          className="w-full rounded-2xl bg-surface px-4 py-4 text-center font-title text-[20px] text-ink"
        />
      </Appear>
    </Step>
  );
}

function Ready({ goals }: { goals: GoalKey[] }) {
  const { nights } = useHealth();
  const progress = useProgress();
  const profile = useProfile();
  const { width } = useWindowDimensions();
  const first = lessonFor(goals, nights, progress.read);
  const done = (then?: string) => {
    finishOnboarding();
    if (then) setTimeout(() => router.push(then as never), 0);
  };
  return (
    <Step
      title={profile.name ? `You're set, ${profile.name}` : `You're set`}
      body="Start with this lesson. Today has your nights and habits; every number opens an explanation."
      actions={
        <>
          {first ? <PrimaryButton label="Read the lesson" onPress={() => done(`/coaching/${first.slug}`)} /> : null}
          <PrimaryButton label="Go to Today" quiet={!!first} onPress={() => done()} />
        </>
      }>
      {first ? (
        <Appear i={1}>
          <Cover cover={first.cover} style={{ width: width - 40, aspectRatio: 4 / 3, borderRadius: 28, borderCurve: 'continuous' }}>
            <View className="flex-1 justify-end gap-1 p-5">
              <Text className="font-ui-strong text-[13px] text-ink-2">{week(first.week)?.title}</Text>
              <Text className="font-title text-[26px] leading-[32px] text-ink">{first.title}</Text>
            </View>
          </Cover>
        </Appear>
      ) : null}
    </Step>
  );
}

function Row({ icon, title, body }: { icon: Icon; title: string; body: string }) {
  return (
    <View className="min-h-[60px] flex-row items-center gap-3 px-4 py-3">
      <View className="w-10 items-center">
        <SymbolView name={icon} size={20} tintColor={color.brandLight} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-ui-strong text-[16px] text-ink">{title}</Text>
        <Text className="font-ui text-[14px] leading-[19px] text-ink-3">{body}</Text>
      </View>
    </View>
  );
}

