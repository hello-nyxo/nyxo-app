import * as Haptics from 'expo-haptics';
import { useRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';

/**
 * Makes a chart inspectable: drag across it to pick one of `count` columns (with a selection
 * haptic per step), let go to clear. A tap picks a column once, for opening it.
 * Horizontal drags scrub; vertical ones still scroll the page.
 */
export function Scrub({
  count,
  onIndex,
  onTap,
  children,
  style,
}: {
  count: number;
  onIndex: (index: number | undefined) => void;
  onTap?: (index: number) => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const width = useRef(1);
  const last = useRef<number | undefined>(undefined);
  const at = (x: number) => Math.min(count - 1, Math.max(0, Math.floor((x / width.current) * count)));

  const move = (x: number) => {
    const i = at(x);
    if (i === last.current) return;
    last.current = i;
    if (process.env.EXPO_OS === 'ios') Haptics.selectionAsync();
    onIndex(i);
  };
  const end = () => {
    if (last.current === undefined) return;
    last.current = undefined;
    onIndex(undefined);
  };

  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-4, 4],
    failOffsetY: [-14, 14],
    onActivate: (e) => move(e.x),
    onUpdate: (e) => move(e.x),
    onFinalize: end,
  });
  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (e) => onTap?.(at(e.x)),
  });
  const gesture = useCompetingGestures(pan, tap);

  if (count < 1) return <View style={style}>{children}</View>;
  return (
    <GestureDetector gesture={gesture}>
      <View style={style} onLayout={(e) => (width.current = Math.max(1, e.nativeEvent.layout.width))}>
        {children}
      </View>
    </GestureDetector>
  );
}
