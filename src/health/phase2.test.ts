import { chronotype } from './chronotype';
import { unusual } from './explain';
import { toNights, type Night } from './night';
import { reportHtml } from './report';
import { sampleData } from './sample-data';
import { withVitals } from './vitals';

const now = new Date(2026, 10, 5, 12);
const sample = sampleData(['a', 'b'], now, 120);
const nights = withVitals(
  toNights(sample.segments).filter((n) => n.kind === 'night'),
  sample.vitals,
);
const H = 3600 * 1000;

describe('vitals', () => {
  it('averages what was recorded while asleep', () => {
    const n = nights[5];
    expect(n.respiratory).toBeGreaterThan(12);
    expect(n.respiratory).toBeLessThan(17);
    expect(n.spo2).toBeGreaterThanOrEqual(94);
    expect(Math.abs(n.temperature!)).toBeLessThan(0.6);
  });

  it('flags the warm night, and only that kind of night', () => {
    const warm = nights[1]; // the sample's cold coming on
    expect(unusual('temperature', warm.temperature, nights)).toBe(true);
    expect(unusual('respiratory', warm.respiratory, nights)).toBe(true);
    expect(nights.slice(3, 30).filter((n) => unusual('temperature', n.temperature, nights)).length).toBeLessThanOrEqual(2);
  });
});

describe('chronotype', () => {
  const at = (day: number, bed: number, hours: number): Night => {
    const start = new Date(2026, 9, day, 0).getTime() + bed * H;
    return { id: String(start), kind: 'night', start, end: start + hours * H, asleep: hours * H, segments: [], source: 't', edited: false, offset: -new Date(start).getTimezoneOffset() };
  };
  // October 2026: the 3rd and 4th, 10th and 11th are a Saturday and Sunday.
  const owl = [4, 3, 11, 10].map((d) => at(d - 1, 26, 9)).concat([5, 6, 7, 8, 9].map((d) => at(d - 1, 24, 7)));

  it('finds a late type from free-day mid-sleep, corrected for catch-up sleep', () => {
    const c = chronotype(owl)!;
    expect(c.kind).toBe('late');
    // Free nights 2:00–11:00 (mid 6:30), less half the catch-up sleep: about 5:47.
    expect(c.midsleep).toBeGreaterThan(17.5);
    expect(c.midsleep).toBeLessThan(18);
    expect(c.bedtime[1] - c.bedtime[0]).toBe(1);
  });

  it('needs free days and work days both', () => {
    expect(chronotype(owl.slice(0, 4))).toBeUndefined();
  });
});

describe('report', () => {
  it('summarises the range for a doctor, without verdicts', () => {
    const html = reportHtml({ nights, naps: [], count: 30, source: 'Apple Health', now: now.getTime() });
    expect(html).toContain('Sleep report');
    expect(html).toContain('Breathing rate asleep');
    expect(html.match(/<tr>/g)!.length).toBeGreaterThan(30);
    expect(html).not.toMatch(/poor|bad sleep|score/i);
  });
});
