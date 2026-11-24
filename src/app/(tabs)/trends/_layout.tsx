import { Stack } from 'expo-router';

import { ProfileButton } from '@/ui/profile-button';
import { stackOptions } from '@/ui/stack';

export default function TrendsLayout() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: 'Trends', headerRight: () => <ProfileButton /> }} />
      {/* Charts here scrub sideways, so going back is an edge swipe only. */}
      <Stack.Screen name="[id]" options={{ headerLargeTitle: false, fullScreenGestureEnabled: false }} />
    </Stack>
  );
}
