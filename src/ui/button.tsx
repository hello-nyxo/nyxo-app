import { Button, Host, Text } from '@expo/ui';
import { controlSize, frame } from '@expo/ui/swift-ui/modifiers';
import { Pressable, Text as Label } from 'react-native';

import { color, font } from './theme';

const ios = process.env.EXPO_OS === 'ios';

/** The one primary action on a screen: a native, full-width button. `quiet` is a plain text action. */
export function PrimaryButton({ label, onPress, quiet }: { label: string; onPress: () => void; quiet?: boolean }) {
  if (quiet) {
    return (
      <Pressable onPress={onPress} hitSlop={8} className="min-h-[44px] items-center justify-center active:opacity-60">
        <Label className="font-title text-[17px] text-brand-light">{label}</Label>
      </Pressable>
    );
  }
  return (
    <Host matchContents={{ vertical: true }} seedColor={color.brand} style={{ width: '100%' }}>
      <Button
        onPress={onPress}
        variant="filled"
        style={ios ? undefined : { width: '100%', height: 54 }}
        modifiers={ios ? [controlSize('large')] : undefined}>
        {/* SwiftUI sizes the capsule to its label, so the label takes the full width. */}
        <Text textStyle={{ fontFamily: font.title, fontSize: 17, textAlign: 'center', color: color.onBrand }} modifiers={ios ? [frame({ maxWidth: 10000 })] : undefined}>
          {label}
        </Text>
      </Button>
    </Host>
  );
}
