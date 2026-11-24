import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';

import type { Profile } from '@/profile';

import { color, font } from './theme';

/** The profile photo, else the name's first letter, else a moon. */
export function Avatar({ profile, size }: { profile: Profile; size: number }) {
  const box = { width: size, height: size, borderRadius: size / 2, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } as const;
  if (profile.avatar) return <Image source={{ uri: profile.avatar }} style={box} contentFit="cover" transition={150} />;
  return (
    <View style={box}>
      {profile.name ? (
        <Text style={{ fontFamily: font.title, fontSize: size * 0.42, color: color.ink }}>{profile.name[0].toUpperCase()}</Text>
      ) : (
        <SymbolView name={{ ios: 'moon.stars.fill', android: 'bedtime' }} size={size * 0.48} tintColor={color.brandLight} />
      )}
    </View>
  );
}
