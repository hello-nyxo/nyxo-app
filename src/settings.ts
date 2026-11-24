import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import { setHour12 } from '@/health/night';

/** App preferences, on device. `clock`: follow the phone, or always 12 or 24 hours. */
export type Settings = { clock: 'system' | '12' | '24' };

const KEY = 'settings.v1';
let settings: Settings = { clock: 'system', ...JSON.parse(Storage.getItemSync(KEY) ?? '{}') };
const listeners = new Set<() => void>();
const apply = () => setHour12(settings.clock === 'system' ? undefined : settings.clock === '12');
apply();

export function setClock(clock: Settings['clock']) {
  settings = { ...settings, clock };
  Storage.setItemSync(KEY, JSON.stringify(settings));
  apply();
  listeners.forEach((l) => l());
}

export function subscribeSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useSettings = () => useSyncExternalStore(subscribeSettings, () => settings);
