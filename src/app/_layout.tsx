import '@/global.css';

import { PortalHost } from '@rn-primitives/portal';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React from 'react';

import { ZenColors } from '@/constants/theme';

import { Platform, StatusBar as RNStatusBar } from 'react-native';
import * as SystemUI from 'expo-system-ui';

import { prewarmZenAudioAssets } from '@/utils/zen-chime';

SplashScreen.preventAutoHideAsync().catch(() => {});

if (Platform.OS === 'android') {
  RNStatusBar.setTranslucent(true);
  RNStatusBar.setBackgroundColor('transparent');
}

const ZenTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: ZenColors.background,
    card: ZenColors.cardSurface,
    border: ZenColors.cardBorder,
    text: ZenColors.textPrimary,
  },
};

export default function RootLayout() {
  React.useEffect(() => {
    SystemUI.setBackgroundColorAsync(ZenColors.background).catch(() => {});
    SplashScreen.hideAsync().catch(() => {});
    prewarmZenAudioAssets();
  }, []);

  return (
    <ThemeProvider value={ZenTheme}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: ZenColors.background },
          animation: 'fade',
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="breathe/[technique]" />
        <Stack.Screen
          name="breathe/session/[technique]"
          options={{ gestureEnabled: false }}
        />
        <Stack.Screen name="meditate/[practice]" />
        <Stack.Screen
          name="meditate/session/[practice]"
          options={{ gestureEnabled: false }}
        />
      </Stack>
      <PortalHost />
    </ThemeProvider>
  );
}
