import { Stack } from 'expo-router'
import translate from '@config/i18n'
import { largeTitleScreenOptions } from '@helpers/navigation'

export const unstable_settings = { anchor: 'index' }

const TonightLayout = () => (
  <Stack screenOptions={largeTitleScreenOptions()}>
    <Stack.Screen
      name="review"
      options={{ title: translate('EVENING.review'), headerLargeTitle: false }}
    />
    <Stack.Screen
      name="quiet"
      options={{ title: translate('EVENING.quiet'), headerLargeTitle: false }}
    />
    <Stack.Screen name="index" options={{ title: translate('TAB.TONIGHT') }} />
    <Stack.Screen
      name="jetlag/index"
      options={{ title: translate('JETLAG.TITLE') }}
    />
    <Stack.Screen
      name="schedule"
      options={{
        title: translate('SCHEDULE.TITLE'),
        headerLargeTitle: false,
        presentation: 'formSheet',
        sheetGrabberVisible: true,
        sheetAllowedDetents: [0.6, 1.0]
      }}
    />
    <Stack.Screen
      name="jetlag/new"
      options={{
        title: translate('JETLAG.NEW_TRIP'),
        headerLargeTitle: false,
        headerShown: false,
        presentation: 'fullScreenModal'
      }}
    />
  </Stack>
)

export default TonightLayout
