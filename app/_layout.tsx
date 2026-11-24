import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Provider } from 'react-redux'
import { PersistGate } from 'redux-persist/integration/react'
import { ThemeProvider } from 'styled-components/native'
import * as Sentry from '@sentry/react-native'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { store, persistor } from '@store/store'
import { nightTheme } from '@styles/themes'
import { setI18nConfig } from '@config/i18n'
import CONFIG from '@config/Config'
import BedtimeCoordinator from '@components/BedtimeCoordinator'
import { initPurchases } from '../src/services/purchases'

setI18nConfig()
initPurchases()

if (CONFIG.SENTRY_DSN && !__DEV__) {
  Sentry.init({ dsn: CONFIG.SENTRY_DSN })
}

SplashScreen.preventAutoHideAsync()

// Nyxo is a night-time product: one committed dark world, no theme switch.
const ThemedApp = () => {
  return (
    <ThemeProvider theme={nightTheme}>
      <StatusBar style="light" />
      <BedtimeCoordinator />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  )
}

const RootLayout = () => {
  const [fontsLoaded] = useFonts({
    'Montserrat-Regular': require('../assets/fonts/Montserrat-Regular.ttf'),
    'Montserrat-Medium': require('../assets/fonts/Montserrat-Medium.ttf'),
    'Montserrat-Bold': require('../assets/fonts/Montserrat-Bold.ttf'),
    'Domine-Regular': require('../assets/fonts/Domine-Regular.ttf'),
    'Domine-Bold': require('../assets/fonts/Domine-Bold.ttf')
  })

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync()
    }
  }, [fontsLoaded])

  if (!fontsLoaded) {
    return null
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <ThemedApp />
        </PersistGate>
      </Provider>
    </GestureHandlerRootView>
  )
}

export default RootLayout
