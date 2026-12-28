import { Stack } from 'expo-router'
import translate from '@config/i18n'
import { largeTitleScreenOptions } from '@helpers/navigation'

const SleepLayout = () => (
  <Stack screenOptions={largeTitleScreenOptions()}>
    <Stack.Screen name="sleep" options={{ title: translate('TAB.SLEEP') }} />
    <Stack.Screen name="night/[date]" options={{ headerLargeTitle: false }} />
  </Stack>
)

export default SleepLayout
