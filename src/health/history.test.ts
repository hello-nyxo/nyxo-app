import { history } from './history';
import { toNights } from './night';
import { sampleData } from './sample-data';

const now = new Date(2026, 10, 5, 12);
const nights = toNights(sampleData(['a', 'b'], now, 120).segments).filter((n) => n.kind === 'night');

describe('history', () => {
  it('shows each of the last 30 nights, and the change from the 30 before', () => {
    const h = history(nights, 30, now.getTime());
    expect(h.bars).toHaveLength(30);
    expect(h.bars.every((b) => b.nights.length === 1)).toBe(true);
    expect(h.change).toBeDefined();
  });

  it('averages weeks over 90 days and months over a year', () => {
    const weeks = history(nights, 90, now.getTime());
    expect(weeks.bars).toHaveLength(13);
    expect(weeks.bars.slice(1).every((b) => b.nights.length >= 1 && b.nights.length <= 7)).toBe(true);

    const months = history(nights, 365, now.getTime());
    expect(months.bars).toHaveLength(12);
    expect(months.bars[0].asleep).toBeUndefined(); // before the sample began
    expect(months.bars[11].label).toMatch(/November/);
    expect(months.change).toBeUndefined(); // no year before to compare with
  });
});
