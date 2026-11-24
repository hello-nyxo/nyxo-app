import { compare, compareActivity, compareHabit, compareSignal, compareTag, SIGNALS } from './insights';
import { bedDay, toNights, type Night } from './night';
import { sampleData } from './sample-data';

const now = new Date(2026, 10, 5, 12);
const sample = sampleData(['evening-habit', 'morning-habit'], now);
const byDay = new Map(sample.days.map((d) => [d.day, d]));
const nights: Night[] = toNights(sample.segments)
  .filter((n) => n.kind === 'night')
  .map((n) => ({
  ...n,
  steps: byDay.get(bedDay(n))?.steps,
  hr: { avg: 55, min: 50 },
}));

describe('compare', () => {
  it('needs a few nights on each side', () => {
    expect(compare(nights.slice(0, 4), () => true)).toBeUndefined();
  });
});

describe('compareHabit', () => {
  it('finds the longer nights the sample builds in for the evening habit', () => {
    const c = compareHabit(nights, { since: '2026-01-01', done: sample.habits['evening-habit'] })!;
    expect(c.with.nights + c.without.nights).toBe(30);
    expect(c.with.asleep - c.without.asleep).toBeGreaterThan(15 * 60 * 1000);
  });

  it('ignores nights before the habit started', () => {
    const c = compareHabit(nights, { since: bedDay(nights[9]), done: sample.habits['evening-habit'] });
    expect((c?.with.nights ?? 0) + (c?.without.nights ?? 0)).toBeLessThanOrEqual(10);
  });
});

describe('compareActivity', () => {
  it('splits at the median and shows more sleep after active days', () => {
    const c = compareActivity(nights)!;
    expect(c.median).toBeGreaterThan(3000);
    expect(c.with.asleep).toBeGreaterThan(c.without.asleep);
  });
});

describe('compareSignal', () => {
  const signal = (key: string) => SIGNALS.find((s) => s.key === key)!;

  it('shows shorter nights after late caffeine', () => {
    const c = compareSignal(nights, sample.days, signal('caffeineLate'))!;
    expect(c.with.asleep).toBeLessThan(c.without.asleep);
  });

  it('shows longer nights after daylight', () => {
    const c = compareSignal(nights, sample.days, signal('daylight'))!;
    expect(c.with.asleep).toBeGreaterThan(c.without.asleep);
  });

  it('says nothing without data', () => {
    expect(compareSignal(nights, [], signal('alcohol'))).toBeUndefined();
  });
});

describe('compareTag', () => {
  it('shows shorter nights after a late meal', () => {
    const c = compareTag(nights, sample.tags.lateMeal)!;
    expect(c.with.asleep).toBeLessThan(c.without.asleep);
  });
});
