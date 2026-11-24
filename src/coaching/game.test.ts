import { toNights } from '@/health/night';
import { sampleData } from '@/health/sample-data';

import { game, PHASES, POINTS, threshold } from './game';
import type { Progress } from './progress';

const now = new Date(2026, 10, 5, 12);
const nights = toNights(sampleData(['a'], now, 120).segments).filter((n) => n.kind === 'night');
const none: Progress = { read: {}, quiz: {}, habits: {}, tags: {} };

describe('game', () => {
  it('starts at the new moon with nothing', () => {
    const g = game([], none);
    expect(g).toMatchObject({ points: 0, level: 1, streak: 0 });
    expect(g.phase).toBe(PHASES[0]);
    expect(g.badges.every((b) => !b.done)).toBe(true);
  });

  it('earns points for nights, sleep and coaching, and never loses them', () => {
    const base = game(nights, none);
    expect(base.points).toBeGreaterThanOrEqual(nights.length * POINTS.night);
    const more = game(nights, { ...none, read: { x: '2026-11-01' }, quiz: { x: 0 }, habits: { h: { since: '2026-11-01', done: ['2026-11-01', '2026-11-02'] } } });
    expect(more.points - base.points).toBe(POINTS.lesson + POINTS.quiz + 2 * POINTS.habit);
    expect(game(nights.slice(0, 10), none).points).toBeLessThan(base.points);
  });

  it('levels up through the phases of the moon', () => {
    const g = game(nights, none);
    expect(g.points).toBeGreaterThanOrEqual(threshold(g.level));
    expect(g.points).toBeLessThan(threshold(g.level + 1));
    expect(g.phase).toBe(PHASES[(g.level - 1) % PHASES.length]);
  });

  it('awards badges once their target is met', () => {
    const b = Object.fromEntries(game(nights, none).badges.map((x) => [x.key, x]));
    expect(b.first.done).toBe(true);
    expect(b.hundred.done).toBe(nights.length >= 100);
    expect(b.year).toMatchObject({ done: false, count: nights.length, target: 365 });
  });
});
