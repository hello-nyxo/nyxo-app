import type { Href } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';

import { habit as findHabit } from '@/coaching';
import type { Progress } from '@/coaching/progress';
import { compareHabit, compareSignal, compareTag, SIGNALS, type Comparison, type SignalKey } from '@/health/insights';
import type { Night } from '@/health/night';
import type { Day } from '@/health/types';

import { PERIOD_ICON } from './habits';
import { color, periodColor } from './theme';

type Icon = SymbolViewProps['name'];

/** What Health records for us, shown with the lesson that explains it. */
export const SIGNAL_INFO: Record<SignalKey, { title: string; icon: Icon; tint: string; lesson: string }> = {
  caffeineLate: { title: 'Caffeine after 2 PM', icon: { ios: 'cup.and.saucer.fill', android: 'coffee' }, tint: color.ink, lesson: 'addicted-to-caffeine' },
  alcohol: { title: 'Alcohol', icon: { ios: 'wineglass.fill', android: 'wine_bar' }, tint: color.ink, lesson: 'alcohol-myths-and-facts' },
  workout: { title: 'Workout', icon: { ios: 'figure.run', android: 'directions_run' }, tint: color.ink, lesson: 'exercise-and-sleep' },
  mindful: { title: 'Mindful minutes', icon: { ios: 'brain.head.profile', android: 'self_improvement' }, tint: color.ink, lesson: 'how-to-fight-the-racing-mind' },
  daylight: { title: '30 min of daylight', icon: { ios: 'sun.max.fill', android: 'light_mode' }, tint: color.ink, lesson: 'morning-routines' },
};

/** What Health doesn't know, one tap each on Today. */
export const TAGS = [
  { key: 'lateMeal', title: 'Late meal', icon: { ios: 'fork.knife', android: 'restaurant' }, tint: color.ink, lesson: 'do-you-eat-at-the-right-time' },
  { key: 'screens', title: 'Screens in bed', icon: { ios: 'iphone', android: 'smartphone' }, tint: color.ink, lesson: 'light-and-displays' },
  { key: 'stress', title: 'Stressful day', icon: { ios: 'bolt.heart.fill', android: 'bolt' }, tint: color.ink, lesson: 'work-and-stress' },
] as const;

export type Effect = { key: string; title: string; icon: Icon; tint: string; href: Href; comparison: Comparison };

/** Every habit, tag and Health signal with enough nights to compare, biggest difference in sleep first. */
export function effects(nights: Night[], days: readonly Day[], progress: Progress): Effect[] {
  const out: Effect[] = [];
  for (const [slug, record] of Object.entries(progress.habits)) {
    const h = findHabit(slug);
    const c = h && compareHabit(nights, record);
    if (h && c) {
      out.push({ key: `habit:${slug}`, title: h.title, icon: PERIOD_ICON[h.period], tint: periodColor[h.period], href: `/coaching/habit/${slug}`, comparison: c });
    }
  }
  for (const tag of TAGS) {
    const c = compareTag(nights, progress.tags[tag.key] ?? []);
    if (c) out.push({ key: `tag:${tag.key}`, title: tag.title, icon: tag.icon, tint: tag.tint, href: `/coaching/${tag.lesson}`, comparison: c });
  }
  for (const signal of SIGNALS) {
    const c = compareSignal(nights, days, signal);
    const info = SIGNAL_INFO[signal.key];
    if (c) out.push({ key: `signal:${signal.key}`, title: info.title, icon: info.icon, tint: info.tint, href: `/coaching/${info.lesson}`, comparison: c });
  }
  const size = (e: Effect) => Math.abs(e.comparison.with.asleep - e.comparison.without.asleep);
  return out.sort((a, b) => size(b) - size(a));
}
