import { ComponentProps } from 'react'
import { Stack } from 'expo-router'
import { palette } from '@styles/themes'

type StackScreenOptions = Extract<
  NonNullable<ComponentProps<typeof Stack>['screenOptions']>,
  object
>

/**
 * Shared iOS-native header treatment: transparent large titles in the brand
 * face, brand text colors for the single night theme, minimal back
 * buttons. Screens set only their `title`.
 */
export const largeTitleScreenOptions = (): StackScreenOptions => ({
  headerTransparent: true,
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerLargeStyle: { backgroundColor: 'transparent' },
  headerLargeTitle: true,
  headerBlurEffect: 'systemUltraThinMaterialDark',
  headerBackButtonDisplayMode: 'minimal',
  headerTintColor: palette.violet,
  headerLargeTitleStyle: {
    fontFamily: 'Montserrat-Bold',
    color: palette.text
  },
  headerTitleStyle: {
    fontFamily: 'Montserrat-Medium',
    color: palette.text
  }
})
