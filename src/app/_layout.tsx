import '@/global.css';

import { DefaultTheme, type ErrorBoundaryProps, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Platform, Pressable, StatusBar as RNStatusBar, Text, View } from 'react-native';
import * as SystemUI from 'expo-system-ui';

import { ZenColors } from '@/constants/theme';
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

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: ZenColors.background,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
      }}>
      <View
        style={{
          width: '100%',
          maxWidth: 340,
          backgroundColor: ZenColors.cardSurface,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: ZenColors.cardBorder,
          padding: 24,
          alignItems: 'center',
        }}>
        <Text
          style={{
            fontFamily: 'serif',
            fontSize: 21,
            fontWeight: '600',
            color: ZenColors.textPrimary,
            textAlign: 'center',
            marginBottom: 8,
          }}>
          Something paused unexpectedly
        </Text>
        <Text
          style={{
            fontSize: 13,
            lineHeight: 19,
            color: ZenColors.textSecondary,
            textAlign: 'center',
            marginBottom: 20,
          }}>
          Your practice preferences are safe on this device. Tap below to continue.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={() => void retry()}
          style={{
            width: '100%',
            minHeight: 46,
            borderRadius: 999,
            backgroundColor: ZenColors.primarySage,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 10,
          }}>
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
            Try Again
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go to home screen"
          onPress={() => {
            try {
              router.replace('/(tabs)');
            } catch {
              void retry();
            }
          }}
          style={{
            width: '100%',
            minHeight: 44,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: ZenColors.cardBorder,
            backgroundColor: ZenColors.background,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ color: ZenColors.textPrimary, fontSize: 14, fontWeight: '600' }}>
            Return Home
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function RootLayout() {
  React.useEffect(() => {
    if (Platform.OS === 'android') {
      RNStatusBar.setTranslucent(true);
      RNStatusBar.setBackgroundColor('transparent');
    }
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
        <Stack.Screen name="settings" />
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
    </ThemeProvider>
  );
}
