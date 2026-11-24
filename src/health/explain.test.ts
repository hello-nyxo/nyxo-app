import { nearest } from '@/ui/time-field';

import { average, METRICS, normal } from './explain';
import { toNights } from './night';
import { sampleData } from './sample-data';

const nights = toNights(sampleData(['a', 'b'], new Date(2026, 10, 5, 12)).segments).filter((n) => n.kind === 'night');

describe('normal', () => {
  it('gives the middle half of the last 30 nights', () => {
    const r = normal('asleep', nights)!;
    expect(r.values).toHaveLength(30);
    expect(r.low).toBeLessThanOrEqual(r.high);
    expect(r.min).toBeLessThanOrEqual(r.low);
    expect(r.high).toBeLessThanOrEqual(r.max);
  });

  it('has no range for two-week metrics or missing data', () => {
    expect(normal('consistency', nights)).toBeUndefined();
    expect(normal('hrv', nights)).toBeUndefined(); // not joined onto these nights
  });

  it('averages the latest nights, matching what the Trends rows show', () => {
    const week = nights.slice(0, 7).reduce((a, n) => a + n.asleep, 0) / 7;
    expect(average('asleep', nights, 7)).toBeCloseTo(week);
    expect(average('consistency', nights, 14)).toBeUndefined();
  });

  it('links every metric to a lesson', () => {
    for (const m of Object.values(METRICS)) expect(m.lesson).toBeTruthy();
  });
});

describe('nearest', () => {
  const around = new Date(2026, 10, 4, 23, 30).getTime();
  const at = (h: number, m = 0) => new Date(2000, 0, 1, h, m);

  it('keeps an evening time on the same day', () => {
    expect(new Date(nearest(around, at(22))).getDate()).toBe(4);
  });

  it('moves an after-midnight time to the next day', () => {
    expect(new Date(nearest(around, at(1))).getDate()).toBe(5);
  });
});
