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
  withTiming,
} from 'react-native-reanimated';

export type ConcentricBreatherProps = {
  phaseLabel: string;
  phaseSeconds: number;
  secondsLeft?: number;
  scaleTarget: number;
  isHold?: boolean;
  cue?: 'left' | 'right';
  isPaused?: boolean;
};

export function ConcentricBreather({
  phaseLabel,
  phaseSeconds,
  secondsLeft,
  scaleTarget,
  isHold = false,
  cue,
  isPaused = false,
}: ConcentricBreatherProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  // Balanced, readable diameter across compact phones, landscape/split-screen, foldables, and tablets
  const maxOrb = windowWidth >= 600 && windowHeight >= 800 ? 224 : 200;
  const minOrb = windowHeight < 520 ? 138 : 178;
  const baseSize = Math.min(Math.max(Math.min(windowWidth * 0.52, windowHeight * 0.34), minOrb), maxOrb);
  const animatedScale = useSharedValue(1);
  const holdPulse = useSharedValue(1);
  const textOpacity = useSharedValue(1);

  const initialTarget = scaleTarget < 1.05 ? 1.0 : scaleTarget;
  const prevPhaseRef = useRef(`${phaseLabel}:${initialTarget}:${isHold}:${cue ?? ''}`);
  const prevPausedRef = useRef(isPaused);
  const phaseStartScaleRef = useRef(1.0);
  const prevTargetScaleRef = useRef(1.0);

  // Gentle guidance hint for intuitive focus — seamless Zen integration
  const subCue = isHold
    ? 'Rest in stillness'
    : phaseLabel.toLowerCase().includes('inhale +')
    ? 'Top off your breath'
    : cue
    ? cue === 'left'
      ? scaleTarget > 1.05
        ? 'Left nostril · breathe in'
        : 'Left nostril · release'
      : scaleTarget > 1.05
      ? 'Right nostril · breathe in'
      : 'Right nostril · release'
    : scaleTarget > 1.05
    ? 'Breathe in slowly'
    : 'Release gently';

  // Zen Philosophy: The center is anchored in stillness (no jumping, shifting, or flickering)
  const [currentLabel, setCurrentLabel] = useState(phaseLabel);
  const [currentSubCue, setCurrentSubCue] = useState(subCue);
  const lastTextKeyRef = useRef(`${phaseLabel}\0${subCue}`);

  // Soft Zen Ink Cross-Dissolve: old text dissolves softly, swaps at 0, new text emerges
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(textOpacity);
      textOpacity.value = 1;
      return;
    }

    const nextKey = `${phaseLabel}\0${subCue}`;

    if (nextKey === lastTextKeyRef.current) return;
    lastTextKeyRef.current = nextKey;

    cancelAnimation(textOpacity);
    textOpacity.value = withTiming(
      0,
      { duration: 150, easing: Easing.out(Easing.sin) },
      (finished) => {
        if (finished) {
          runOnJS(setCurrentLabel)(phaseLabel);
          runOnJS(setCurrentSubCue)(subCue);
          textOpacity.value = withTiming(1, {
            duration: 240,
            easing: Easing.in(Easing.sin),
          });
        }
      }
    );
  }, [phaseLabel, subCue, textOpacity, reduceMotion]);

  // Smooth respiratory transitions on the outer halo rings
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(animatedScale);
      cancelAnimation(holdPulse);
      animatedScale.value = 1;
      holdPulse.value = 1;
      return;
    }

    if (isPaused) {
      cancelAnimation(animatedScale);
      cancelAnimation(holdPulse);
      prevPausedRef.current = true;
      return;
    }

    const normalizedTarget = scaleTarget < 1.05 ? 1.0 : scaleTarget;
    const phaseKey = `${phaseLabel}:${normalizedTarget}:${isHold}:${cue ?? ''}`;
    const wasPaused = prevPausedRef.current;
    const isNewPhase = phaseKey !== prevPhaseRef.current;
    prevPausedRef.current = false;
    prevPhaseRef.current = phaseKey;

    if (!wasPaused || isNewPhase) {
      phaseStartScaleRef.current = prevTargetScaleRef.current;
      prevTargetScaleRef.current = normalizedTarget;
    }

    if (isHold) {
      // Smoothly land animatedScale on the exact Hold target to stay locked with audio's 320ms settle
      const holdScale = scaleTarget >= 1.05 ? scaleTarget : 1.0;
      animatedScale.value = withTiming(holdScale, {
        duration: 320,
        easing: Easing.out(Easing.sin),
      });
      holdPulse.value = withTiming(1.0, { duration: 220, easing: Easing.out(Easing.sin) }, (finished) => {
        if (finished) {
          holdPulse.value = withRepeat(
            withTiming(1.015, {
              duration: 2000,
              easing: Easing.inOut(Easing.sin),
            }),
            -1,
            true
          );
        }
      });
    } else {
      holdPulse.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.sin) });

      // Balanced respiratory expansion: follows scaleTarget (e.g. 1.12 -> 1.18 for Physiological Sigh)
      const isExhale = scaleTarget < 1.05;
      const targetScaleValue = normalizedTarget;

      // Exact 1:1 symmetric sine S-curve matching zen-chime.ts's equal-dB cosine volume glide
      const easing = Easing.inOut(Easing.sin);

      let duration = Math.max(phaseSeconds * 1000, 400);

      // When resuming from pause within the same breath phase (including 1.5s Inhale+ or 8s Exhale),
      // compute exact remaining fraction relative to phaseStartScale -> targetScale
      if (wasPaused && !isNewPhase) {
        const totalTravel = Math.max(
          0.02,
          Math.abs(targetScaleValue - phaseStartScaleRef.current)
        );
        const remainingTravel = Math.max(
          0,
          isExhale
            ? animatedScale.value - targetScaleValue
            : targetScaleValue - animatedScale.value
        );
        const fraction = Math.min(1, Math.max(0, remainingTravel / totalTravel));
        duration = Math.max(250, Math.round(fraction * phaseSeconds * 1000));
      }

      animatedScale.value = withTiming(targetScaleValue, {
        duration,
        easing,
      });
    }
  }, [phaseLabel, phaseSeconds, scaleTarget, isHold, cue, isPaused, animatedScale, holdPulse, reduceMotion]);

  useEffect(() => {
    return () => {
      cancelAnimation(animatedScale);
      cancelAnimation(holdPulse);
      cancelAnimation(textOpacity);
    };
  }, [animatedScale, holdPulse, textOpacity]);

  // Outermost halo ring — translucent sage aura blooming smoothly in sync with audio
  const outerRingStyle = useAnimatedStyle(() => {
    const s = animatedScale.value * holdPulse.value;
    const norm = Math.max(0, Math.min(1.15, (s - 1) / 0.18));
    return {
      transform: [{ scale: 1 + (s - 1) * 1.10 }],
      opacity: 0.24 + norm * 0.18,
    };
  });

  // Middle frosted ring — soft concentric intermediate halo matched to audio flow
  const midRingStyle = useAnimatedStyle(() => {
    const s = animatedScale.value * holdPulse.value;
    const norm = Math.max(0, Math.min(1.15, (s - 1) / 0.18));
    return {
      transform: [{ scale: 1 + (s - 1) * 0.75 }],
      opacity: 0.38 + norm * 0.16,
    };
  });

  const animatedTextStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  const displaySeconds = secondsLeft ?? phaseSeconds;
  const shownLabel = reduceMotion ? phaseLabel : currentLabel;
  const shownSubCue = reduceMotion ? subCue : currentSubCue;

  return (
    <View
      className="items-center justify-center"
      style={{ width: baseSize * 1.20, height: baseSize * 1.20 }}>
      {/* ── Outer Concentric Ring 1 (Translucent Sage Aura Ring) ── */}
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
          outerRingStyle,
        ]}
      />

      {/* ── Mid Concentric Ring 2 (Organic Zen Sage Hairline — Zero Harsh White Line) ── */}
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
          midRingStyle,
        ]}
      />

      {/* ── Inner Core Disc 3 (Frosted Sanctuary Disc — The Still Center) ── */}
      <View
        className="absolute rounded-full items-center justify-center shadow-md"
        style={{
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
        }}>
        <Animated.View
          style={[
            {
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              paddingHorizontal: 10,
            },
            animatedTextStyle,
          ]}>
          {/* Primary Phase Label (Centered, Generous Negative Space) */}
          <View style={{ height: 34, justifyContent: 'center', alignItems: 'center', width: '100%' }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={1.15}
              className="text-zen-charcoal font-semibold text-center tracking-tight"
              style={{
                fontFamily: 'serif',
                fontSize: 23,
                color: '#222522',
              }}>
              {shownLabel}
            </Text>
          </View>

          {/* Sub-cue guiding text (Clear, intuitive focus hint) */}
          <View style={{ height: 20, justifyContent: 'center', alignItems: 'center', marginTop: 2, width: '100%' }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
              maxFontSizeMultiplier={1.15}
              className="text-zen-muted text-xs font-normal text-center"
              style={{ color: '#657267' }}>
              {shownSubCue}
            </Text>
          </View>

          {/* Countdown timer badge (Delicate Zen Sage Capsule) */}
          <View style={{ height: 26, justifyContent: 'center', alignItems: 'center', marginTop: 6 }}>
            <View className="px-3 py-0.5 rounded-full bg-zen-sage/10 border border-zen-sage/20 items-center justify-center">
              <Text
                maxFontSizeMultiplier={1.15}
                className="text-zen-sage text-[11px] font-semibold"
                style={{ color: '#4E7158', fontVariant: ['tabular-nums'] }}>
                {displaySeconds}s
              </Text>
            </View>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}
