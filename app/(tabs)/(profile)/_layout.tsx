import { Stack } from 'expo-router'
import translate from '@config/i18n'
import { largeTitleScreenOptions } from '@helpers/navigation'

const ProfileLayout = () => (
  <Stack screenOptions={largeTitleScreenOptions()}>
    <Stack.Screen
      name="profile"
      options={{ title: translate('TAB.PROFILE') }}
    />
  </Stack>
)

export default ProfileLayout
