import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

/** Who's sleeping: a name and a photo, both on this device only. */
export type Profile = { name?: string; avatar?: string };

const KEY = 'profile.v1';
let profile: Profile = JSON.parse(Storage.getItemSync(KEY) ?? '{}');
const listeners = new Set<() => void>();

function save(next: Profile) {
  profile = next;
  Storage.setItemSync(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export const setName = (name: string) => save({ ...profile, name: name.trim() || undefined });

/** Picks a square photo and keeps a copy in the app's documents, so it outlives the picker's cache. */
export async function pickAvatar() {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return;
  // A new name each time, so cached images of the old photo don't linger.
  const copy = new File(Paths.document, `avatar-${Date.now()}.jpg`);
  new File(asset.uri).copy(copy);
  removeAvatarFile();
  save({ ...profile, avatar: copy.uri });
}

function removeAvatarFile() {
  if (!profile.avatar) return;
  try {
    new File(profile.avatar).delete();
  } catch {
    // Already gone.
  }
}

export function removeAvatar() {
  removeAvatarFile();
  save({ ...profile, avatar: undefined });
}

export function useProfile() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => profile,
  );
}
