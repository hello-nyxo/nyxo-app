import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import type { GoalKey } from '@/coaching/focus';

/**
 * Whether onboarding is done, what you said you want to work on, and which first steps you've
 * taken (for Today's getting-started list). On device.
 */
export type Onboarding = { done: boolean; goals: GoalKey[]; seen: Partial<Record<'night' | 'explain', true>>; guideHidden?: boolean };

const KEY = 'onboarding.v1';
let state: Onboarding = { done: false, goals: [], seen: {}, ...JSON.parse(Storage.getItemSync(KEY) ?? '{}') };
const listeners = new Set<() => void>();

function save(next: Onboarding) {
  state = next;
  Storage.setItemSync(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export const setGoals = (goals: GoalKey[]) => save({ ...state, goals });
export const finishOnboarding = () => save({ ...state, done: true });
export const markSeen = (key: keyof Onboarding['seen']) => {
  if (!state.seen[key]) save({ ...state, seen: { ...state.seen, [key]: true } });
};
export const hideGuide = () => save({ ...state, guideHidden: true });
/** Development builds: see onboarding and the guide again. */
export const resetOnboarding = () => save({ done: false, goals: [], seen: {} });

export const useOnboarding = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
