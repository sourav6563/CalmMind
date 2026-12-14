import React, { useEffect, useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export type MeditationHaloProps = {
  currentPrompt?: string;
  isPaused?: boolean;
  secondsLeft?: number;
  isMinimal?: boolean;
};

function formatCountdown(totalSec: number): string {
  const m = Math.floor(Math.max(0, totalSec) / 60);
  const s = Math.max(0, totalSec) % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function MeditationHalo({
  currentPrompt = 'Rest in quiet stillness',
  isPaused = false,
  secondsLeft,
  isMinimal = false,
}: MeditationHaloProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  // Compact, lighter stillness scale harmonizing with the breathing orb across phones, split-screen & tablets
  const maxHalo = windowWidth >= 600 && windowHeight >= 800 ? 220 : 196;
  const minHalo = windowHeight < 520 ? 138 : 178;
  const baseSize = Math.min(Math.max(Math.min(windowWidth * 0.52, windowHeight * 0.34), minHalo), maxHalo);
  const isNarrow = windowWidth < 375;
  const pulse = useSharedValue(1);
  const promptOpacity = useSharedValue(1);
  const [displayedPrompt, setDisplayedPrompt] = useState(currentPrompt);
  const lastPromptRef = useRef(currentPrompt);

  // Slow, subtle focus pulse; non-guided sessions stay closer to stillness.
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }

    if (isPaused) {
      cancelAnimation(pulse);
      return;
    }

    const targetScale = isMinimal ? 1.04 : 1.06;
    const cycleDuration = isMinimal ? 10000 : 8500;

    pulse.value = withSequence(
      withTiming(1.0, { duration: 350, easing: Easing.out(Easing.sin) }),
      withRepeat(
        withTiming(targetScale, {
          duration: cycleDuration,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true,
      ),
    );
  }, [isMinimal, isPaused, pulse, reduceMotion]);

  // Smooth cross-fade transition sequence when prompt changes
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(promptOpacity);
      promptOpacity.value = 1;
      return;
    }

    if (currentPrompt === lastPromptRef.current) return;
    lastPromptRef.current = currentPrompt;

    cancelAnimation(promptOpacity);
    promptOpacity.value = withSequence(
      withTiming(0, { duration: 300, easing: Easing.out(Easing.ease) }, (finished) => {
        if (finished) {
          runOnJS(setDisplayedPrompt)(currentPrompt);
        }
      }),
      withTiming(1, { duration: 450, easing: Easing.in(Easing.ease) }),
    );
  }, [currentPrompt, promptOpacity, reduceMotion]);

  useEffect(() => {
    return () => {
      cancelAnimation(pulse);
      cancelAnimation(promptOpacity);
    };
  }, [pulse, promptOpacity]);

  const outerHaloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value * 1.04 }],
    opacity: 0.30 + (pulse.value - 1) * 2.0,
  }));

  const midHaloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + (pulse.value - 1) * 0.60 }],
    opacity: 0.45 + (pulse.value - 1) * 1.2,
  }));

  const innerDiscStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + (pulse.value - 1) * 0.22 }],
  }));

  const promptTextStyle = useAnimatedStyle(() => ({
    opacity: promptOpacity.value,
    transform: [{ scale: 0.96 + promptOpacity.value * 0.04 }],
  }));

  return (
    <View
      className="items-center justify-center"
      style={{ width: baseSize * 1.18, height: baseSize * 1.18 }}>
      {/* ── 1. Outermost Sage Aura Ring (Living Breath) ── */}
      <Animated.View
        className="absolute rounded-full"
        style={[
          {
            width: baseSize * 1.10,
            height: baseSize * 1.10,
            backgroundColor: 'rgba(78, 113, 88, 0.08)',
            borderWidth: 0.5,
            borderColor: 'rgba(78, 113, 88, 0.16)',
            shadowColor: '#3D5A45',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.10,
            shadowRadius: 18,
            elevation: 3,
          },
          outerHaloStyle,
        ]}
      />

      {/* ── 2. Mid Frosted Ring (Organic Zen Sage Hairline — Zero Harsh White Line) ── */}
      <Animated.View
        className="absolute rounded-full"
        style={[
          {
            width: baseSize * 0.88,
            height: baseSize * 0.88,
            backgroundColor: 'rgba(255, 255, 255, 0.28)',
            borderWidth: 0.5,
            borderColor: 'rgba(78, 113, 88, 0.18)',
            shadowColor: '#2C3E32',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.04,
            shadowRadius: 8,
            elevation: 2,
          },
          midHaloStyle,
        ]}
      />

      {/* ── 3. Inner Sanctuary Core Disc (The Still Center) ── */}
      <Animated.View
        className="absolute rounded-full items-center justify-center shadow-md"
        style={[
          {
            width: baseSize * 0.70,
            height: baseSize * 0.70,
            backgroundColor: 'rgba(255, 255, 255, 0.89)',
            borderWidth: 0.5,
            borderColor: 'rgba(224, 218, 204, 0.65)',
            shadowColor: '#2C3E32',
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.06,
            shadowRadius: 12,
            elevation: 2,
            paddingHorizontal: 10,
            paddingVertical: 10,
          },
          innerDiscStyle,
        ]}>
        <Animated.View
          style={[
            {
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              paddingHorizontal: 6,
              height: 40,
            },
            promptTextStyle,
          ]}>
          <Text
            maxFontSizeMultiplier={1.15}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            className="text-zen-muted font-normal text-center"
            style={{
              fontFamily: 'serif',
              fontSize: isNarrow ? 12.5 : 13.5,
              lineHeight: isNarrow ? 17 : 18.5,
              letterSpacing: 0.2,
              color: '#657267',
              textAlign: 'center',
            }}
            numberOfLines={2}
            ellipsizeMode="tail">
            {((reduceMotion ? currentPrompt : displayedPrompt)?.trim()) || 'Rest in quiet stillness'}
          </Text>
        </Animated.View>

        {/* Countdown timer badge (Delicate Zen Sage Capsule with Immersion auto-dim) */}
        {secondsLeft !== undefined && (
          <View
            style={{
              height: 24,
              justifyContent: 'center',
              alignItems: 'center',
              marginTop: 6,
            }}>
            <View className="px-2.5 py-0.5 rounded-full bg-zen-sage/10 border border-zen-sage/20 items-center justify-center">
              <Text
                maxFontSizeMultiplier={1.15}
                className="text-zen-sage text-[10.5px] font-semibold"
                style={{ color: '#4E7158', fontVariant: ['tabular-nums'] }}>
                {formatCountdown(secondsLeft)}
              </Text>
            </View>
          </View>
        )}
      </Animated.View>
    </View>
  );
}
