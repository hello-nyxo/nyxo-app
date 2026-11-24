// Every app and device that wrote sleep to Health, and how often Nyxo used it.
import { dayKey } from '@/lib/days';

import type { Night, Segment } from './night';

export type Source = {
  name: string;
  /** Days it recorded any sleep on. */
  days: number;
  /** Nights where its recording was the one used (the most detailed of those that night). */
  used: number;
  /** Whether it records sleep stages, not just time asleep or in bed. */
  stages: boolean;
  first: number;
  last: number;
};

const STAGES = new Set(['core', 'deep', 'rem']);

/** Most-used first. Hand edits aren't a source. */
export function sources(segments: Segment[], nights: Night[]): Source[] {
  const by = new Map<string, Segment[]>();
  for (const s of segments) by.set(s.source, [...(by.get(s.source) ?? []), s]);
  return [...by]
    .filter(([name]) => name !== 'manual')
    .map(([name, list]) => ({
      name,
      days: new Set(list.map((s) => dayKey(s.end))).size,
      used: nights.filter((n) => n.source === name).length,
      stages: list.some((s) => STAGES.has(s.stage)),
      first: Math.min(...list.map((s) => s.start)),
      last: Math.max(...list.map((s) => s.end)),
    }))
    .sort((a, b) => b.used - a.used || b.days - a.days);
}
