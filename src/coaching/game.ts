// The sleep game: points for sleeping, levels as phases of the moon, a streak and badges.
// Points are only ever earned, never lost, and a short night just earns fewer. Naps don't count.
import { chronotype } from '@/health/chronotype';
import { bedDay, type Night } from '@/health/night';
import { addDays } from '@/lib/days';
import { wall } from '@/lib/zone';

import type { Progress } from './progress';
import { passed } from './quiz';

const H = 3600 * 1000;
export const GOAL = 7 * H;

/** What earns points. */
export const POINTS = { night: 10, goal: 10, steady: 10, habit: 5, lesson: 20, quiz: 20 } as const;

/** One level per phase, then round again: new moon to full and back. */
export const PHASES = [
  { name: 'New moon', ios: 'moonphase.new.moon' },
  { name: 'Waxing crescent', ios: 'moonphase.waxing.crescent' },
  { name: 'First quarter', ios: 'moonphase.first.quarter' },
  { name: 'Waxing gibbous', ios: 'moonphase.waxing.gibbous' },
  { name: 'Full moon', ios: 'moonphase.full.moon' },
  { name: 'Waning gibbous', ios: 'moonphase.waning.gibbous' },
  { name: 'Last quarter', ios: 'moonphase.last.quarter' },
  { name: 'Waning crescent', ios: 'moonphase.waning.crescent' },
] as const;

/** Points needed to reach level `n` (level 1 is free): 150, 450, 900, … growing gently. */
export const threshold = (n: number) => 75 * (n - 1) * n;

export type Badge = { key: string; title: string; icon: string; count: number; target: number; done: boolean };

const minutes = (n: Night) => {
  const d = wall(n.start, n.offset);
  return (d.getHours() * 60 + d.getMinutes() + 720) % 1440; // after noon, so midnight doesn't split
};

/** The longest run of consecutive days in a sorted list of day keys. */
function longestRun(days: string[]) {
  let best = 0;
  let run = 0;
  days.forEach((d, i) => {
    run = i > 0 && addDays(days[i - 1], 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

/** The run of consecutive days ending at the latest one. */
function currentRun(days: string[]) {
  let run = days.length ? 1 : 0;
  for (let i = days.length - 1; i > 0 && addDays(days[i - 1], 1) === days[i]; i--) run++;
  return run;
}

/** `nights` newest first, no naps. */
export function game(nights: Night[], progress: Progress) {
  const oldest = [...nights].reverse();
  const usual = [...nights.map(minutes)].sort((a, b) => a - b)[nights.length >> 1] ?? 0;
  // Steady: within 45 minutes of your own usual bedtime, so a night owl's late bedtime counts.
  const steady = (n: Night) => Math.abs(minutes(n) - usual) <= 45;
  const goal = (n: Night) => n.asleep >= GOAL;
  const clock = chronotype(nights);
  const inWindow = (n: Night) => {
    if (!clock) return false;
    const h = minutes(n) / 60;
    return h >= clock.bedtime[0] && h <= clock.bedtime[1];
  };

  const habitDays = Object.values(progress.habits).reduce((s, h) => s + h.done.length, 0);
  const lessons = Object.keys(progress.read).length;
  const quizzes = Object.values(progress.quiz).filter(passed).length;
  const points =
    oldest.reduce((s, n) => s + POINTS.night + (goal(n) ? POINTS.goal : 0) + (steady(n) ? POINTS.steady : 0), 0) +
    habitDays * POINTS.habit +
    lessons * POINTS.lesson +
    quizzes * POINTS.quiz;

  let level = 1;
  while (points >= threshold(level + 1)) level++;
  const from = threshold(level);
  const to = threshold(level + 1);

  const goalDays = [...new Set(oldest.filter(goal).map(bedDay))].sort();
  const steadyDays = [...new Set(oldest.filter(steady).map(bedDay))].sort();
  const lastNight = nights[0] ? bedDay(nights[0]) : undefined;
  const streak = lastNight && goalDays[goalDays.length - 1] === lastNight ? currentRun(goalDays) : 0;
  const best = longestRun(goalDays);
  const longestHabit = Math.max(0, ...Object.values(progress.habits).map((h) => h.done.length));

  const badge = (key: string, title: string, icon: string, count: number, target: number): Badge => ({
    key,
    title,
    icon,
    count: Math.min(count, target),
    target,
    done: count >= target,
  });
  const badges = [
    badge('first', 'First night', 'moon.zzz.fill', nights.length, 1),
    badge('week', 'Seven 7-hour nights in a row', 'flame.fill', best, 7),
    badge('steady', 'A steady week', 'metronome.fill', longestRun(steadyDays), 7),
    badge('window', 'Ten nights in your window', 'clock.fill', oldest.filter(inWindow).length, 10),
    badge('month', '30 nights', 'calendar', nights.length, 30),
    badge('habit', 'A habit for 21 days', 'checkmark.seal.fill', longestHabit, 21),
    badge('lessons', 'Ten lessons', 'book.pages.fill', lessons, 10),
    badge('hundred', '100 nights', 'star.fill', nights.length, 100),
    badge('year', 'A year of nights', 'sparkles', nights.length, 365),
  ];

  // Last night's points, so Today can show what it earned.
  const latest = nights[0] ? POINTS.night + (goal(nights[0]) ? POINTS.goal : 0) + (steady(nights[0]) ? POINTS.steady : 0) : 0;

  return { points, level, phase: PHASES[(level - 1) % PHASES.length], from, to, streak, best, badges, latest };
}
