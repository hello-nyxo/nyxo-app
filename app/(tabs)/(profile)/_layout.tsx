import { Stack } from 'expo-router'
import translate from '@config/i18n'
import { largeTitleScreenOptions } from '@helpers/navigation'

export const unstable_settings = { anchor: 'profile' }

const ProfileLayout = () => (
  <Stack screenOptions={largeTitleScreenOptions()}>
    <Stack.Screen
      name="profile"
      options={{ title: translate('TAB.PROFILE') }}
    />
    <Stack.Screen
      name="coach-report"
      options={{
        title: translate('COACH_REPORT.title'),
        headerLargeTitle: false
      }}
    />
    <Stack.Screen
      name="data"
      options={{ title: translate('DATA.title'), headerLargeTitle: false }}
    />
    <Stack.Screen
      name="records/[kind]"
      options={{ title: translate('DATA.title'), headerLargeTitle: false }}
    />
  </Stack>
)

export default ProfileLayout
