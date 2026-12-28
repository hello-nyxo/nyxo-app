import { useState } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { FadeOut } from 'react-native-reanimated'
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
import { usePurchaseUpdates } from '@hooks/usePro'
import { initPurchases } from '../src/services/purchases'

// A paywall opened from a direct link still needs a screen to dismiss to.
export const unstable_settings = { anchor: '(tabs)' }

setI18nConfig()
initPurchases()

if (CONFIG.SENTRY_DSN && !__DEV__) {
  Sentry.init({ dsn: CONFIG.SENTRY_DSN })
}

void SplashScreen.preventAutoHideAsync()
if (process.env.EXPO_OS === 'ios') {
  SplashScreen.setOptions({ fade: true, duration: 320 })
}

// Android starts with its system moon icon. Hand off to the portrait once
// the image has decoded. iOS presents the full artwork in the storyboard.
function AndroidLaunch() {
  const [visible, setVisible] = useState(true)
  if (!visible) return null
  return (
    <Animated.Image
      accessible={false}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      source={require('../assets/nyxo-portrait.png')}
      resizeMode="cover"
      fadeDuration={0}
      exiting={FadeOut.duration(320)}
      onLoadEnd={() => {
        SplashScreen.hide()
        setVisible(false)
      }}
    />
  )
}

// Nyxo is a night-time product: one committed dark world, no theme switch.
const ThemedApp = () => {
  usePurchaseUpdates()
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
  const [fontsLoaded, fontError] = useFonts({
    'Montserrat-Regular': require('../assets/fonts/Montserrat-Regular.ttf'),
    'Montserrat-Medium': require('../assets/fonts/Montserrat-Medium.ttf'),
    'Montserrat-Bold': require('../assets/fonts/Montserrat-Bold.ttf'),
    'Domine-Regular': require('../assets/fonts/Domine-Regular.ttf'),
    'Domine-Bold': require('../assets/fonts/Domine-Bold.ttf')
  })

  if (!fontsLoaded && !fontError) return null

  // Keep the native splash through settings restoration and first layout.
  const android = process.env.EXPO_OS === 'android'
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <GestureHandlerRootView
          style={{ flex: 1, backgroundColor: '#17132d' }}
          onLayout={android ? undefined : SplashScreen.hide}>
          <ThemedApp />
          {android && <AndroidLaunch />}
        </GestureHandlerRootView>
      </PersistGate>
    </Provider>
  )
}

export default RootLayout
