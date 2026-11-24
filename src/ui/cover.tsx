import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { image } from '@/coaching';

import { color } from './theme';

/**
 * A Contentful photo with Nyxo's treatment: a neutral dark scrim from the bottom, so mixed
 * stock photography sits in the monochrome night and text on it stays legible.
 */
export function Cover({ cover, children, style }: { cover?: string; children?: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: color.raised }, style]}>
      <Image source={image(cover)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      <LinearGradient
        colors={['rgba(10,10,11,0)', 'rgba(10,10,11,0.4)', 'rgba(10,10,11,0.94)']}
        locations={[0.25, 0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}
