import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZenColors } from '@/constants/theme';

export default function NotFoundScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: ZenColors.background,
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 24,
        paddingHorizontal: 24,
        alignItems: 'center',
        justifyContent: 'center',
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
            fontSize: 22,
            fontWeight: '600',
            color: ZenColors.textPrimary,
            textAlign: 'center',
            marginBottom: 8,
          }}>
          Page not found
        </Text>
        <Text
          style={{
            fontSize: 13,
            lineHeight: 19,
            color: ZenColors.textSecondary,
            textAlign: 'center',
            marginBottom: 20,
          }}>
          This link isn’t available in CalmMind. Head back home to begin a breathing or meditation practice.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Return to home screen"
          onPress={() => router.replace('/(tabs)')}
          style={{
            width: '100%',
            minHeight: 46,
            borderRadius: 999,
            backgroundColor: ZenColors.primarySage,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
            Return Home
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
