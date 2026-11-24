import { Stack } from 'expo-router';

import { ProfileButton } from '@/ui/profile-button';
import { photoOptions, stackOptions } from '@/ui/stack';

export default function CoachingLayout() {
  return (
    <Stack screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ title: 'Coaching', headerRight: () => <ProfileButton /> }} />
      <Stack.Screen name="week/[slug]" options={photoOptions} />
      <Stack.Screen name="[slug]" options={photoOptions} />
      <Stack.Screen name="habit/[slug]" options={photoOptions} />
      <Stack.Screen name="quiz/[slug]" options={{ presentation: 'modal', headerLargeTitle: false, title: '' }} />
    </Stack>
  );
}
