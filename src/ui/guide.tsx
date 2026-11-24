import { Link, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';

import { habitsFor, lessonFor } from '@/coaching/focus';
import type { Progress } from '@/coaching/progress';
import type { Night } from '@/health/night';
import { EASE } from '@/lib/motion';
import { hideGuide, useOnboarding } from '@/onboarding';

import { explain } from './stat';
import { color } from './theme';

type Step = { key: string; title: string; done: boolean; href?: Href };

/** The first things worth doing in Nyxo, ticked off as you do them. */
export function steps(progress: Progress, nights: Night[], seen: ReturnType<typeof useOnboarding>['seen'], goals: ReturnType<typeof useOnboarding>['goals']): Step[] {
  const lesson = lessonFor(goals, nights, progress.read);
  const habit = habitsFor(goals)[0];
  const started = Object.keys(progress.habits).length > 0;
  return [
    { key: 'lesson', title: 'Read your first lesson', done: Object.keys(progress.read).length > 0, href: lesson ? `/coaching/${lesson.slug}` : undefined },
    { key: 'habit', title: 'Start a habit', done: started, href: habit ? `/coaching/habit/${habit.slug}` : undefined },
    { key: 'tick', title: 'Tick off a habit today', done: Object.values(progress.habits).some((h) => h.done.length > 0) },
    { key: 'night', title: 'Open last night', done: !!seen.night || !nights.length, href: nights[0] ? `/trends/${nights[0].id}` : undefined },
    { key: 'explain', title: 'Tap a number to see what it means', done: !!seen.explain || !nights.length, href: nights[0] ? explain('asleep', nights[0].id) : undefined },
  ];
}

/** Today: getting started, until everything on it is done or it's put away. */
export function Guide({ progress, nights }: { progress: Progress; nights: Night[] }) {
  const { seen, goals, guideHidden } = useOnboarding();
  const list = steps(progress, nights, seen, goals);
  const done = list.filter((s) => s.done).length;
  if (guideHidden || done === list.length) return null;
  return (
    <Animated.View exiting={FadeOut.duration(200)} layout={LinearTransition.easing(EASE.out)}>
      <View className="gap-1 rounded-[28px] bg-surface pb-2 pt-4" style={{ borderCurve: 'continuous' }}>
      <View className="flex-row items-center gap-3 px-4 pb-2">
        <View className="flex-1 gap-1.5">
          <Text className="font-title text-[17px] text-ink">Getting started</Text>
          <View className="h-1.5 overflow-hidden rounded-full bg-raised">
            <View className="h-full rounded-full bg-brand-light" style={{ width: `${(done / list.length) * 100}%` }} />
          </View>
        </View>
        <Text className="font-ui-strong text-[14px] text-ink-3 tabular-nums">
          {done} of {list.length}
        </Text>
        <Pressable onPress={hideGuide} hitSlop={10} accessibilityLabel="Hide getting started" className="active:opacity-60">
          <SymbolView name={{ ios: 'xmark', android: 'close' }} size={14} tintColor={color.ink3} />
        </Pressable>
      </View>
      {list.map((s) => {
        const row = (
          <Pressable disabled={s.done || !s.href} className="min-h-[46px] flex-row items-center gap-3 px-4 active:opacity-60">
            <SymbolView
              name={s.done ? { ios: 'checkmark.circle.fill', android: 'check_circle' } : { ios: 'circle', android: 'radio_button_unchecked' }}
              size={22}
              tintColor={s.done ? color.mint : color.ink3}
            />
            <Text className={`flex-1 font-ui-strong text-[16px] ${s.done ? 'text-ink-3 line-through' : 'text-ink'}`}>{s.title}</Text>
            {!s.done && s.href ? <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right' }} size={13} tintColor={color.ink3} /> : null}
          </Pressable>
        );
        return s.href && !s.done ? (
          <Link key={s.key} href={s.href} asChild>
            {row}
          </Link>
        ) : (
          <View key={s.key}>{row}</View>
        );
      })}
      </View>
    </Animated.View>
  );
}
