import { startOf } from '@/lib/days';
import { deviceOffset, offsetIn, shortest, wall } from '@/lib/zone';

import { jetLag } from './jetlag';
import type { Night } from './night';

const H = 3600 * 1000;
const home = deviceOffset(new Date(2026, 10, 1).getTime());

/** Nights at 23:00–07:00 on the home clock, newest first; the latest `away` of them at `offset`. */
function nights(count: number, away = 0, offset = home): Night[] {
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(2026, 10, 20 - i, 23).getTime();
    const there = i < away;
    const shifted = there ? start - (offset - home) * 60000 : start; // 23:00 on that clock
    return { id: String(i), kind: 'night', start: shifted, end: shifted + 8 * H, asleep: 7.5 * H, segments: [], source: 'test', edited: false, offset: there ? offset : home };
  });
}
const morning = new Date(2026, 10, 21, 9).getTime();
const hours = (ms: number) => (ms - startOf('2026-11-21').getTime()) / H;

describe('jetLag', () => {
  it('is quiet at home and across a daylight saving change', () => {
    expect(jetLag(nights(10), morning, home)).toBeUndefined();
    expect(jetLag(nights(10), morning, home - 60)).toBeUndefined();
  });

  it('plans the first day after flying west', () => {
    const j = jetLag(nights(10), morning, home - 420)!;
    expect(j).toMatchObject({ shift: -420, day: 1, days: 5 });
    expect(hours(j.bed)).toBeCloseTo(20.5); // 23:00 local, pulled 2.5 h toward the body clock
    expect(j.wake - j.bed).toBe(8 * H);
    expect(hours(j.light[0])).toBeCloseTo(19); // evening light pushes the clock later
    expect(hours(j.dark[0])).toBeCloseTo(22);
  });

  it('plans flying east, with morning light avoided while the body is still behind', () => {
    const j = jetLag(nights(10), morning, home + 420)!;
    expect(j).toMatchObject({ shift: 420, day: 1, days: 7 });
    expect(hours(j.bed)).toBeCloseTo(26); // 2:00 tonight
    expect(hours(j.light[0])).toBeCloseTo(12);
    expect(hours(j.dark[0])).toBeCloseTo(9);
  });

  it('counts nights slept in the new zone and ends once the body clock arrives', () => {
    expect(jetLag(nights(10, 2, home - 420), morning, home - 420)).toMatchObject({ day: 3 });
    expect(jetLag(nights(10, 5, home - 420), morning, home - 420)).toBeUndefined();
  });

  it('takes the shorter way round the clock', () => {
    expect(jetLag(nights(10), morning, home + 780)?.shift).toBe(-660);
  });
});

describe('zones', () => {
  it('reads wall clocks in another zone', () => {
    const at = Date.UTC(2026, 10, 21, 12);
    expect(wall(at, 0).getHours()).toBe(12);
    expect(wall(at, -300).getHours()).toBe(7);
  });

  it('knows IANA zones', () => {
    expect(offsetIn('America/New_York', Date.UTC(2026, 0, 15))).toBe(-300);
    expect(offsetIn('America/New_York', Date.UTC(2026, 6, 15))).toBe(-240);
    expect(offsetIn('Not/AZone', Date.UTC(2026, 0, 15))).toBeUndefined();
    expect(shortest(1380)).toBe(-60);
  });
});
