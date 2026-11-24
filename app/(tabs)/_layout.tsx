import { NativeTabs } from 'expo-router/unstable-native-tabs'
import { Redirect } from 'expo-router'
import translate from '@config/i18n'
import { useAppSelector } from '@hooks/redux'
import { palette } from '@styles/themes'

const TabLayout = () => {
  const onboardingCompleted = useAppSelector(
    (state) => state.settings.onboardingCompleted
  )

  if (!onboardingCompleted) {
    return <Redirect href="/onboarding" />
  }

  return (
    <NativeTabs tintColor={palette.violet}>
      <NativeTabs.Trigger name="(tonight)">
        <NativeTabs.Trigger.Label>
          {translate('TAB.TONIGHT')}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="moon.stars.fill" md="bedtime" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(sleep)">
        <NativeTabs.Trigger.Label>
          {translate('TAB.SLEEP')}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="bed.double.fill" md="hotel" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(coaching)">
        <NativeTabs.Trigger.Label>
          {translate('TAB.COACHING')}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.fill" md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(profile)">
        <NativeTabs.Trigger.Label>
          {translate('TAB.PROFILE')}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.fill" md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}

export default TabLayout
