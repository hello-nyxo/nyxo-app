import '@/global.css';

import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useHealth } from '@/health/use-health';
import { armSplashTimeout, hideSplash } from '@/lib/splash';
import { useOnboarding } from '@/onboarding';
import { color } from '@/ui/theme';

armSplashTimeout();

const night = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: color.night, card: color.night, text: color.ink, primary: color.brandLight, border: color.line },
};

/** Sheets that open from any tab: what a number means, correcting a night, and your profile. */
const sheet = { presentation: 'formSheet', sheetGrabberVisible: true, headerShown: false, contentStyle: { backgroundColor: color.surface } } as const;

export default function RootLayout() {
  // The splash holds until Health has answered, so Today's first frame is the real one.
  const { access } = useHealth();
  const onboarding = useOnboarding();
  useEffect(() => {
    if (access !== 'loading') hideSplash();
  }, [access]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.night }}>
      <ThemeProvider value={night}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.night } }}>
          {/* First run is onboarding alone; the app opens once it's done. */}
          <Stack.Protected guard={!onboarding.done}>
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={onboarding.done}>
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="explain/[metric]" options={{ ...sheet, sheetAllowedDetents: [0.55, 1] }} />
            <Stack.Screen name="edit/[id]" options={{ ...sheet, sheetAllowedDetents: [0.85, 1] }} />
            <Stack.Screen name="profile" options={{ ...sheet, sheetAllowedDetents: [1], contentStyle: { backgroundColor: color.night } }} />
          </Stack.Protected>
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
