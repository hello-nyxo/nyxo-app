import Storage from 'expo-sqlite/kv-store';

import type { Correction, Corrections } from './night';

// Hand corrections to sleep sessions, kept on device. Health itself is never changed.
const KEY = 'health.corrections';
let corrections: Corrections = JSON.parse(Storage.getItemSync(KEY) ?? '{}');
const listeners = new Set<() => void>();

export const getCorrections = () => corrections;

export function subscribeCorrections(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Merges a change into a session's correction; `undefined` fields are cleared. */
export function correct(id: string, change: Partial<Correction>) {
  const next: Correction = { ...corrections[id], ...change };
  for (const key of Object.keys(next) as (keyof Correction)[]) {
    const value = next[key];
    if (value === undefined || (Array.isArray(value) && !value.length)) delete next[key];
  }
  const { [id]: _old, ...rest } = corrections;
  corrections = Object.keys(next).length ? { ...rest, [id]: next } : rest;
  Storage.setItemSync(KEY, JSON.stringify(corrections));
  listeners.forEach((l) => l());
}

/** Back to what Health recorded. */
export const resetCorrection = (id: string) => correct(id, { start: undefined, end: undefined, awake: undefined, merge: undefined, split: undefined, kind: undefined });
