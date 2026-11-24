import { Stack } from 'expo-router'
import translate from '@config/i18n'
import { largeTitleScreenOptions } from '@helpers/navigation'

const CoachingLayout = () => (
  <Stack screenOptions={largeTitleScreenOptions()}>
    <Stack.Screen
      name="coaching"
      options={{ title: translate('TAB.COACHING') }}
    />
    <Stack.Screen name="week/[slug]" options={{ headerLargeTitle: false }} />
    <Stack.Screen
      name="lesson/[slug]"
      options={{ headerLargeTitle: false, title: '' }}
    />
  </Stack>
)

export default CoachingLayout
