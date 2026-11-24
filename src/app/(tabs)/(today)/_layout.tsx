import { Stack } from 'expo-router';

import { ProfileButton } from '@/ui/profile-button';
import { stackOptions } from '@/ui/stack';

export default function TodayLayout() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: 'Today', headerRight: () => <ProfileButton /> }} />
    </Stack>
  );
}
