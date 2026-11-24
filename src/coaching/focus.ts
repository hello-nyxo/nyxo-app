// What you want to work on, and what that means: the lessons and habits to start with.
import type { SymbolViewProps } from 'expo-symbols';

import type { Night } from '@/health/night';

import { habits, lessons, type Lesson, type Metric } from '.';
import { problems } from './recommend';

export type GoalKey = 'longer' | 'faster' | 'steady' | 'rested' | 'learn';

export const GOALS: { key: GoalKey; title: string; icon: SymbolViewProps['name']; metrics: Metric[] }[] = [
  { key: 'longer', title: 'Sleep longer', icon: { ios: 'bed.double.fill', android: 'hotel' }, metrics: ['duration'] },
  { key: 'faster', title: 'Fall asleep faster', icon: { ios: 'moon.zzz.fill', android: 'bedtime' }, metrics: ['efficiency'] },
  { key: 'steady', title: 'Keep a steady rhythm', icon: { ios: 'metronome.fill', android: 'av_timer' }, metrics: ['consistency', 'jetlag'] },
  { key: 'rested', title: 'Wake up rested', icon: { ios: 'sunrise.fill', android: 'wb_twilight' }, metrics: ['duration', 'consistency'] },
  { key: 'learn', title: 'Understand my sleep', icon: { ios: 'book.pages.fill', android: 'menu_book' }, metrics: [] },
];

const metricsOf = (goals: GoalKey[]) => [...new Set(GOALS.filter((g) => goals.includes(g.key)).flatMap((g) => g.metrics))];

/** The goal your nights point to: whatever is furthest from healthy, or learning when there's no data yet. */
export function suggestGoal(nights: Night[]): GoalKey {
  if (nights.length < 3) return 'learn';
  const p = problems(nights);
  const [worst, how] = (Object.entries(p) as [Metric, number][]).sort((a, b) => b[1] - a[1])[0];
  if (how < 0.2) return 'learn';
  return worst === 'duration' ? 'longer' : worst === 'efficiency' ? 'faster' : 'steady';
}

/** How well a lesson covers the goals' metrics (0 when it doesn't say). */
const fit = (l: Lesson, metrics: Metric[]) => metrics.reduce((s, m) => s + (l.weights?.[m] ?? 0), 0);

/** Up to `count` habits for the goals, best-fitting first; the program's first habits when nothing fits. */
export function habitsFor(goals: GoalKey[], count = 3) {
  const metrics = metricsOf(goals);
  const byLesson = new Map(lessons.map((l) => [l.slug, l]));
  const scored = habits.map((h, i) => ({ h, i, score: fit(byLesson.get(h.lesson)!, metrics) }));
  return scored
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, count)
    .map((s) => s.h);
}

/**
 * The first unread lesson to read: what the goals ask for, weighed with what the nights show.
 * Without goals or data, the start of the program.
 */
export function lessonFor(goals: GoalKey[], nights: Night[], read: Readonly<Record<string, string>>) {
  const metrics = metricsOf(goals);
  const p = problems(nights);
  const unread = lessons.filter((l) => !read[l.slug]);
  if (!metrics.length && !nights.length) return unread[0];
  const score = (l: Lesson) => fit(l, metrics) + (Object.keys(p) as Metric[]).reduce((s, m) => s + p[m] * (l.weights?.[m] ?? 0), 0);
  const weighted = unread.filter((l) => l.weights);
  return weighted.sort((a, b) => score(b) - score(a))[0] ?? unread[0];
}
