import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Volume2, VolumeX } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Platform, Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BotanicalGlyph } from "@/components/icons/botanical-glyphs";
import { CloseIcon } from "@/components/icons/ui-icons";
import { ConcentricBreather } from "@/components/session/concentric-breather";
import { SessionScrubber } from "@/components/session/session-scrubber";
import { Badge, getBadgeFg } from "@/components/ui/badge";
import { getTechnique, TECHNIQUES } from "@/constants/techniques";
import { useBreathPhase } from "@/hooks/use-breath-phase";
import { useHaptics } from "@/hooks/use-haptics";
import { safeActivateKeepAwake, safeDeactivateKeepAwake } from "@/utils/keep-awake";
import { saveRecentSession } from "@/utils/recent-sessions";
import {
  modulateZenBreathscapePhase,
  pauseZenBreathscape,
  prepareZenBreathscape,
  releaseZenBreathscape,
  resumeZenBreathscape,
  setBreathPlaybackListener,
  setZenBreathscapeMuted,
  setZenBreathscapePreRollPaused,
  startZenBreathscape,
  stopZenBreathscapeImmediately,
} from "@/utils/zen-chime";

const BREATH_IMAGE = require("@/assets/images/draft-breathe-slate-mist.webp");

function formatPracticeTime(seconds: number): string {
  if (seconds < 60) {
    return `${Math.max(1, Math.round(seconds))} sec`;
  }
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} min`;
}

export default function ActiveBreatheSessionScreen() {
  const {
    technique: id,
    cycles: cyclesParam,
    sound = "1",
    guidance,
  } = useLocalSearchParams<{
    technique: string;
    cycles?: string;
    sound?: string;
    guidance?: string;
  }>();

  const insets = useSafeAreaInsets();
  const haptics = useHaptics();

  const technique = getTechnique(id) ?? TECHNIQUES[0];
  const parsedCycles =
    cyclesParam !== undefined
      ? parseInt(cyclesParam, 10)
      : technique.cyclesDefault;
  const rawCycles =
    !isNaN(parsedCycles) && parsedCycles >= 0
      ? parsedCycles
      : technique.cyclesDefault;
  const clampedRawCycles = rawCycles > 60 ? 60 : rawCycles;
  const targetCycles =
    technique.id === "four-seven-eight" && (clampedRawCycles === 0 || clampedRawCycles > 8)
      ? technique.cyclesDefault
      : clampedRawCycles;

  // Sound enabled by default unless explicitly 0 or silent
  const initialSoundActive = sound !== "0" && guidance !== "silent";
  const [isSoundMuted, setIsSoundMuted] = useState(!initialSoundActive);
  const isSoundMutedRef = useRef(isSoundMuted);
  useEffect(() => {
    isSoundMutedRef.current = isSoundMuted;
  }, [isSoundMuted]);

  const cycleSeconds = technique.phases.reduce((sum, p) => sum + p.seconds, 0);
  const trailingHoldSeconds =
    targetCycles > 0 &&
    technique.phases.length > 0 &&
    !!technique.phases[technique.phases.length - 1]?.hold
      ? technique.phases[technique.phases.length - 1].seconds
      : 0;
  const totalSessionSeconds =
    targetCycles > 0 ? cycleSeconds * targetCycles - trailingHoldSeconds : 0;

  // Session state (permanent 3-second countdown to prepare posture & mind)
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [prepCount, setPrepCount] = useState<number>(3);
  const [isCompleted, setIsCompleted] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const isPrepping = prepCount > 0;
  const prepCountRef = useRef(prepCount);
  useEffect(() => {
    prepCountRef.current = prepCount;
  }, [prepCount]);
  const showExitConfirmRef = useRef(showExitConfirm);
  useEffect(() => {
    showExitConfirmRef.current = showExitConfirm;
  }, [showExitConfirm]);
  const isCompletedRef = useRef(isCompleted);
  useEffect(() => {
    isCompletedRef.current = isCompleted;
  }, [isCompleted]);
  const breathOwnerRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const prepAccumulatedMsRef = useRef(0);
  const hasSavedRecentRef = useRef(false);
  const pausedByBackgroundRef = useRef(false);
  const remotePausedTargetRef = useRef<boolean | null>(null);
  const hasStartedBreathscapeRef = useRef(false);
  const justStartedAudioCommitRef = useRef(false);
  const lastModulatedPhaseRef = useRef<{ cycle: number; phaseIndex: number }>({
    cycle: -1,
    phaseIndex: -1,
  });

  // Reanimated values for smooth 3s countdown swell (continuous single breath, zero bouncing)
  const reduceMotion = useReducedMotion();
  const prepScale = useSharedValue(1);
  const numberOpacity = useSharedValue(1);

  useEffect(() => {
    const owner = prepareZenBreathscape({
      isMuted: isSoundMutedRef.current,
      sessionTitle: technique.name,
    });
    breathOwnerRef.current = owner;
    elapsedMsRef.current = 0;
    prepAccumulatedMsRef.current = 0;
    hasSavedRecentRef.current = false;
    return () => {
      stopZenBreathscapeImmediately(owner);
      releaseZenBreathscape(owner);
    };
  }, [technique.id, technique.name]);

  // Keep silent audio pre-roll aligned with pause/mute state during the 3s countdown
  useEffect(() => {
    if (!isPrepping || isCompleted) return;
    setZenBreathscapePreRollPaused(isPaused || isSoundMuted);
  }, [isPrepping, isPaused, isSoundMuted, isCompleted]);

  // Keep screen awake during active breathing practice
  useEffect(() => {
    const tag = "breathe-session";
    if (!isPaused && !isCompleted) {
      void safeActivateKeepAwake(tag);
    } else {
      void safeDeactivateKeepAwake(tag);
    }
    return () => {
      void safeDeactivateKeepAwake(tag);
    };
  }, [isPaused, isCompleted]);

  // Synchronize remote media controls (lockscreen media controls / bluetooth headsets)
  useEffect(() => {
    setBreathPlaybackListener((isPlaying) => {
      if (isCompletedRef.current || prepCountRef.current > 0) {
        return;
      }
      // Breathing relies on the visual rAF pacer; refuse remote resume while confirmation dialog is open or app is backgrounded
      if (isPlaying && (showExitConfirmRef.current || AppState.currentState !== "active")) {
        pauseZenBreathscape({ immediate: true, hideLockScreen: true });
        return;
      }
      const nextPaused = !isPlaying;
      remotePausedTargetRef.current = nextPaused;
      if (nextPaused) {
        pauseZenBreathscape({ immediate: true });
      }
      setIsPaused((prev) => {
        if (prev === nextPaused) {
          remotePausedTargetRef.current = null;
          return prev;
        }
        return nextPaused;
      });
    });
    return () => {
      setBreathPlaybackListener(null);
    };
  }, []);

  // Start continuous Zen Breathscape ambient drone after prep countdown
  useEffect(() => {
    if (
      !isPrepping &&
      !isPaused &&
      !isCompleted &&
      !hasStartedBreathscapeRef.current
    ) {
      hasStartedBreathscapeRef.current = true;
      justStartedAudioCommitRef.current = true;
      if (!hasSavedRecentRef.current) {
        hasSavedRecentRef.current = true;
        void saveRecentSession(technique.id, "breathe");
      }
      lastModulatedPhaseRef.current = { cycle: 1, phaseIndex: 0 };
      const nextAfterFirst = technique.phases[1];
      startZenBreathscape({
        isMuted: isSoundMuted,
        firstPhaseSeconds: technique.phases[0]?.seconds,
        isPartialInhale:
          !!technique.phases[0]?.label.toLowerCase().includes("inhale") &&
          !!nextAfterFirst?.label.includes("+"),
        sessionTitle: technique.name,
      });
    }
  }, [isPrepping, isPaused, isCompleted, isSoundMuted, technique.phases, technique.id, technique.name]);

  // Sync mute state with ambient engine (only when user actively toggles mute during session)
  const prevMutedRef = useRef(isSoundMuted);
  useEffect(() => {
    if (isPrepping) {
      prevMutedRef.current = isSoundMuted;
      return;
    }
    if (prevMutedRef.current === isSoundMuted) return;
    prevMutedRef.current = isSoundMuted;
    setZenBreathscapeMuted(isSoundMuted);
  }, [isSoundMuted, isPrepping]);

  // Auto-pause breathing pacer & audio cleanly if the app moves into background (even if already paused via dialog)
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background" && !isCompleted) {
        pausedByBackgroundRef.current = true;
        pauseZenBreathscape({ immediate: true, hideLockScreen: true });
        setIsPaused(true);
        // Play/Pause button is hidden during 3s prep countdown, so reveal Resume dialog if backgrounded early
        if (isPrepping) {
          setShowExitConfirm(true);
        }
      }
    });
    return () => sub.remove();
  }, [isCompleted, isPrepping]);

  // Continuous 3s expansive swell on the circular disk (single silky curve, preserves position across pause/resume)
  useEffect(() => {
    if (!isPrepping) return;
    if (reduceMotion) {
      cancelAnimation(prepScale);
      prepScale.value = 1;
      return;
    }
    if (isPaused) {
      cancelAnimation(prepScale);
      return;
    }

    const remainingPrepMs = Math.max(400, 3000 - prepAccumulatedMsRef.current);
    if (prepScale.value < 1.005) {
      prepScale.value = 1;
    }
    prepScale.value = withTiming(1.12, {
      duration: remainingPrepMs,
      easing: Easing.out(Easing.sin),
    });
  }, [isPrepping, isPaused, prepScale, reduceMotion]);

  // Settling countdown digit cross-dissolve (3 -> 2 -> 1)
  useEffect(() => {
    if (!isPrepping || isPaused) return;

    if (reduceMotion) {
      cancelAnimation(numberOpacity);
      numberOpacity.value = 1;
      return;
    }

    cancelAnimation(numberOpacity);
    numberOpacity.value = 0.35;
    numberOpacity.value = withTiming(1, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
    });
  }, [isPrepping, prepCount, numberOpacity, isPaused, reduceMotion]);

  // Drift-free 3s wall-clock prep countdown (never resets partial seconds across pause/resume)
  useEffect(() => {
    if (!isPrepping || isPaused) return;

    const runStartedAt = Date.now();
    let finishedPrep = false;

    const interval = setInterval(() => {
      if (finishedPrep) return;
      const totalPrepMs = prepAccumulatedMsRef.current + (Date.now() - runStartedAt);
      const nextCount = Math.max(0, 3 - Math.floor(totalPrepMs / 1000));
      if (nextCount === 0) {
        finishedPrep = true;
        clearInterval(interval);
        setPrepCount(0);
        return;
      }
      setPrepCount((prev) => (prev === nextCount ? prev : nextCount));
    }, 100);

    return () => {
      clearInterval(interval);
      if (!finishedPrep) {
        prepAccumulatedMsRef.current += Date.now() - runStartedAt;
      }
    };
  }, [isPrepping, isPaused]);

  useEffect(() => {
    return () => {
      cancelAnimation(prepScale);
      cancelAnimation(numberOpacity);
    };
  }, [prepScale, numberOpacity]);

  const prepAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: prepScale.value }],
  }));

  const numberAnimatedStyle = useAnimatedStyle(() => ({
    opacity: numberOpacity.value,
  }));

  // Breathing state machine (pure, peaceful practice with user's background sound)
  const phaseState = useBreathPhase(technique.phases, {
    running: !isPaused && !isPrepping && !isCompleted,
    cycles: targetCycles,
    onCycleEnd: () => {},
    onEnd: () => {
      // Gentle somatic completion feedback; final Exhale already dissolved ambient sound smoothly
      haptics.done();
      if (targetCycles > 0) {
        setElapsedSeconds(totalSessionSeconds);
      }
      setIsCompleted(true);
    },
  });

  // Dynamic breath volume modulation (organic swell on Inhale, tranquil Hold, soft Exhale)
  useEffect(() => {
    if (isPrepping || isPaused || isCompleted) return;

    // Guard: only modulate when the phase or cycle actually changes
    if (
      lastModulatedPhaseRef.current.cycle === phaseState.cycle &&
      lastModulatedPhaseRef.current.phaseIndex === phaseState.phaseIndex
    ) {
      return;
    }
    lastModulatedPhaseRef.current = {
      cycle: phaseState.cycle,
      phaseIndex: phaseState.phaseIndex,
    };

    // Gentle tactile feedback on each breath phase transition
    haptics.tick();

    const currentPhase = technique.phases[phaseState.phaseIndex];
    if (!currentPhase) return;

    const prevPhase =
      phaseState.phaseIndex > 0
        ? technique.phases[phaseState.phaseIndex - 1]
        : technique.phases[technique.phases.length - 1];
    const nextPhase =
      technique.phases[(phaseState.phaseIndex + 1) % technique.phases.length];

    const isHoldAfterExhale =
      !!currentPhase.hold &&
      (prevPhase?.label.toLowerCase().includes("exhale") ||
        currentPhase.scale <= 1.05);
    const isPartialInhale =
      currentPhase.label.toLowerCase().includes("inhale") &&
      !!nextPhase?.label.includes("+");

    // Detect if this is the final exhale of the entire practice
    const isFinalCycle = targetCycles > 0 && phaseState.cycle >= targetCycles;
    const isFinalExhalePhase =
      isFinalCycle &&
      (phaseState.phaseIndex === technique.phases.length - 1 ||
        (!!technique.phases[technique.phases.length - 1]?.hold &&
          phaseState.phaseIndex === technique.phases.length - 2));

    modulateZenBreathscapePhase({
      phaseLabel: currentPhase.label,
      durationSeconds: currentPhase.seconds,
      isHoldAfterExhale,
      isFinalPhase: isFinalExhalePhase,
      isPartialInhale,
    });
  }, [
    isPrepping,
    isPaused,
    isCompleted,
    targetCycles,
    phaseState.phaseIndex,
    phaseState.cycle,
    technique.phases,
    haptics,
  ]);

  // Pause / resume ambient soundscape with session controls (only on pause state transition)
  const getRemainingPhaseMsRef = useRef(phaseState.getRemainingMs);
  useEffect(() => {
    getRemainingPhaseMsRef.current = phaseState.getRemainingMs;
  }, [phaseState.getRemainingMs]);

  const prevPausedRef = useRef(isPaused);
  useEffect(() => {
    if (isPrepping || isCompleted) {
      prevPausedRef.current = isPaused;
      justStartedAudioCommitRef.current = false;
      return;
    }
    if (justStartedAudioCommitRef.current) {
      justStartedAudioCommitRef.current = false;
      prevPausedRef.current = isPaused;
      return;
    }
    if (prevPausedRef.current === isPaused) {
      remotePausedTargetRef.current = null;
      return;
    }
    prevPausedRef.current = isPaused;

    // If remote notification pause already halted audio synchronously, just keep lockscreen/state aligned
    if (remotePausedTargetRef.current === true && isPaused) {
      remotePausedTargetRef.current = null;
      if (pausedByBackgroundRef.current || AppState.currentState !== "active") {
        pausedByBackgroundRef.current = false;
        pauseZenBreathscape({ immediate: true, hideLockScreen: true });
      }
      return;
    }
    remotePausedTargetRef.current = null;

    if (isPaused) {
      const fromBackground =
        pausedByBackgroundRef.current || AppState.currentState !== "active";
      pausedByBackgroundRef.current = false;
      pauseZenBreathscape({
        immediate: fromBackground,
        hideLockScreen: fromBackground,
      });
    } else {
      pausedByBackgroundRef.current = false;
      resumeZenBreathscape({ remainingMs: getRemainingPhaseMsRef.current() });
    }
  }, [isPaused, isPrepping, isCompleted]);

  // When session completes, guarantee sound is fully stopped
  useEffect(() => {
    if (isCompleted) {
      stopZenBreathscapeImmediately(breathOwnerRef.current);
    }
  }, [isCompleted]);

  // Drift-free wall-clock elapsed timer (accurate for Open Flow and mid-range Android)
  useEffect(() => {
    if (isPaused || isPrepping || isCompleted) return;

    const runStartedAt = Date.now();
    const timer = setInterval(() => {
      const totalMs = elapsedMsRef.current + (Date.now() - runStartedAt);
      const rawSeconds = Math.floor(totalMs / 1000);
      const nextSeconds =
        targetCycles > 0 ? Math.min(totalSessionSeconds, rawSeconds) : rawSeconds;
      setElapsedSeconds((prev) => (prev === nextSeconds ? prev : nextSeconds));
    }, 500);

    return () => {
      clearInterval(timer);
      elapsedMsRef.current += Date.now() - runStartedAt;
    };
  }, [isPaused, isPrepping, isCompleted, targetCycles, totalSessionSeconds]);

  const safeGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/breathe");
    }
  }, []);

  const handleClose = useCallback(() => {
    haptics.tick();
    if (isCompleted) {
      stopZenBreathscapeImmediately(breathOwnerRef.current);
      releaseZenBreathscape(breathOwnerRef.current);
      safeGoBack();
      return;
    }
    // Always pause and show confirmation dialog whenever cross button is tapped
    remotePausedTargetRef.current = null;
    setIsPaused(true);
    setShowExitConfirm(true);
  }, [haptics, isCompleted, safeGoBack]);

  const handleResumePractice = useCallback(() => {
    haptics.tick();
    remotePausedTargetRef.current = null;
    setShowExitConfirm(false);
    setIsPaused(false);
  }, [haptics]);

  const handleConfirmExit = () => {
    haptics.tick();
    stopZenBreathscapeImmediately(breathOwnerRef.current);
    releaseZenBreathscape(breathOwnerRef.current);
    setShowExitConfirm(false);
    safeGoBack();
  };

  const handleCompleteDone = () => {
    haptics.tick();
    stopZenBreathscapeImmediately(breathOwnerRef.current);
    releaseZenBreathscape(breathOwnerRef.current);
    safeGoBack();
  };

  // Harmonize Android system back button & navigation gesture with in-app confirmation
  useEffect(() => {
    const onBackPress = () => {
      // If session is already completed, allow natural exit
      if (isCompleted) {
        return false;
      }
      // If confirmation dialog is already open, back button resumes practice
      if (showExitConfirm) {
        handleResumePractice();
        return true;
      }
      // Otherwise, pause practice and show confirmation dialog
      handleClose();
      return true;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => subscription.remove();
  }, [isCompleted, showExitConfirm, handleClose, handleResumePractice]);

  const handleTogglePause = () => {
    if (isPrepping) return;
    remotePausedTargetRef.current = null;
    const next = !isPaused;
    setIsPaused(next);
  };

  const handleToggleMute = () => {
    haptics.tick();
    setIsSoundMuted((prev) => !prev);
  };

  const handleSkipPrep = () => {
    haptics.tick();
    cancelAnimation(prepScale);
    setPrepCount(0);
  };

  return (
    <View
      className="flex-1 bg-zen-cream relative"
      style={{ flex: 1, backgroundColor: "#F7F5EE", position: "relative" }}
    >
      <StatusBar style="dark" />

      {/* ── Background Landscape Artwork ── */}
      <Image
        source={BREATH_IMAGE}
        style={{ width: "100%", height: "100%", position: "absolute" }}
        contentFit="cover"
        contentPosition="center"
        priority="high"
      />

      {/* Full-screen Ambient Zen Mist Veil (Subtle whisper haze so watercolor stays crisp) */}
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(247, 245, 238, 0.06)",
        }}
        pointerEvents="none"
      />

      {/* Soft Top Morning Mist Scrim (Light header legibility without washing out clouds) */}
      <LinearGradient
        colors={["rgba(247, 245, 238, 0.38)", "rgba(247, 245, 238, 0.10)", "transparent"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 110 }}
        pointerEvents="none"
      />

      {/* Soft Bottom Mist Whisper (Translucent scrim so water reflections stay clear) */}
      <LinearGradient
        colors={["transparent", "rgba(247, 245, 238, 0.10)", "rgba(247, 245, 238, 0.26)"]}
        style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 100 }}
        pointerEvents="none"
      />

      {/* ── Top Bar ───────────────────────────────────────────── */}
      <View
        className="px-6 flex-row items-center justify-between z-10 w-full self-center"
        style={{ paddingTop: insets.top + 12, maxWidth: 600 }}
      >
        {/* Quick In-Session Sound Mute Toggle */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isSoundMuted ? "Unmute sound" : "Mute sound"}
          hitSlop={8}
          onPress={handleToggleMute}
          className="w-11 h-11 rounded-full bg-white/85 border border-zen-border/80 items-center justify-center active:scale-95 shadow-2xs"
        >
          {isSoundMuted ? (
            <VolumeX size={15} color="#6B7068" />
          ) : (
            <Volume2 size={15} color="#4E7158" />
          )}
        </Pressable>

        {/* Centered Session Info */}
        <View className="flex-1 px-2 items-center">
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            maxFontSizeMultiplier={1.2}
            className="text-zen-charcoal text-lg font-semibold tracking-wide text-center"
            style={{ fontFamily: "serif" }}
          >
            {technique.name}
          </Text>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            className="text-zen-sage text-xs font-semibold mt-0.5"
          >
            {targetCycles > 0
              ? formatPracticeTime(totalSessionSeconds)
              : "Open Flow"}
          </Text>
        </View>

        {/* Frosted Close Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close session"
          hitSlop={8}
          onPress={handleClose}
          className="w-11 h-11 rounded-full bg-white/85 border border-zen-border/80 items-center justify-center active:scale-95 shadow-2xs"
        >
          <CloseIcon size={15} color="#222522" />
        </Pressable>
      </View>

      {/* ── Center Content: Preparation vs Active Visualizer ──── */}
      <View className="flex-1 items-center justify-center px-6 z-10">
        {isPrepping ? (
          <View className="items-center justify-center gap-3">
            {/* Animated Pulsing Countdown Disk (Clean Round Geometry, Matching Zen Design) */}
            <Animated.View
              style={[
                {
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  backgroundColor: "rgba(78, 113, 88, 0.08)",
                  borderWidth: 1,
                  borderColor: "rgba(78, 113, 88, 0.20)",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                },
                prepAnimatedStyle,
              ]}
            >
              <View
                style={[
                  {
                    width: 74,
                    height: 74,
                    borderRadius: 37,
                    backgroundColor: "rgba(255, 255, 255, 0.96)",
                    borderWidth: 1,
                    borderColor: "rgba(234, 230, 219, 0.95)",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  },
                  Platform.select({
                    ios: {
                      shadowColor: "#2C3E32",
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: 0.08,
                      shadowRadius: 10,
                    },
                    default: {
                      shadowColor: "#2C3E32",
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: 0.08,
                      shadowRadius: 10,
                      elevation: 3,
                    },
                  }),
                ]}
              >
                <Animated.View
                  style={[
                    { alignItems: "center", justifyContent: "center" },
                    numberAnimatedStyle,
                  ]}
                >
                  <Text
                    className="text-zen-sage text-3xl font-semibold"
                    style={{ fontFamily: "serif" }}
                  >
                    {prepCount}
                  </Text>
                </Animated.View>
              </View>
            </Animated.View>

            <View className="items-center gap-1.5 mt-2">
              <Text
                className="text-zen-charcoal text-xl font-semibold tracking-wide text-center"
                style={{ fontFamily: "serif" }}
              >
                Get ready
              </Text>
              <View
                style={{
                  height: 38,
                  justifyContent: "center",
                  alignItems: "center",
                  paddingHorizontal: 12,
                }}
              >
                <Text className="text-zen-muted text-xs text-center max-w-[280px] leading-5 font-medium">
                  Settle in and get comfortable.
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip preparation countdown"
              onPress={handleSkipPrep}
              className="mt-2 px-4 py-1.5 rounded-full bg-white/85 border border-zen-border/90 active:scale-95 shadow-2xs"
            >
              <Text className="text-zen-charcoal text-xs font-semibold">
                Skip
              </Text>
            </Pressable>
          </View>
        ) : (
          <ConcentricBreather
            phaseLabel={phaseState.phase.label}
            phaseSeconds={phaseState.phase.seconds}
            secondsLeft={phaseState.secondsLeft}
            scaleTarget={phaseState.phase.scale ?? 1.0}
            isHold={!!phaseState.phase.hold}
            cue={phaseState.phase.cue}
            isPaused={isPaused}
          />
        )}
      </View>

      {/* ── Bottom Timeline Scrubber & Controls ───────────────── */}
      <View
        className="w-full pb-8 z-10"
        style={{ paddingBottom: Math.max(insets.bottom + 14, 28) }}
      >
        <SessionScrubber
          isPaused={isPaused}
          onTogglePause={handleTogglePause}
          disabled={isPrepping}
        />
      </View>

      {/* ── Early Exit Confirmation Dialog ───────────────────── */}
      {showExitConfirm && (
        <View
          className="absolute inset-0 bg-black/45 z-30"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 24,
              paddingTop: Math.max(insets.top + 16, 24),
              paddingBottom: Math.max(insets.bottom + 16, 24),
            }}
          >
          <View
            className="w-full bg-zen-cream rounded-3xl p-5 items-center border border-zen-border shadow-2xl"
            style={{ maxWidth: 340 }}
          >
            <View className="mb-2.5">
              <Badge color={technique.badgeColor} size={46}>
                <BotanicalGlyph
                  icon={technique.icon}
                  color={getBadgeFg(technique.badgeColor)}
                  size={23}
                />
              </Badge>
            </View>

            <Text
              className="text-zen-charcoal text-[22px] leading-7 font-semibold text-center mb-1.5"
              style={{ fontFamily: "serif" }}
            >
              Pause your practice?
            </Text>

            <Text className="text-zen-muted text-xs text-center leading-5 mb-4 px-2">
              Take all the time you need. Would you like to resume or finish your practice?
            </Text>

            {/* Action Buttons: Centered 240x48dp Pills */}
            <View className="w-full gap-2.5 items-center">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Resume practice"
                onPress={handleResumePractice}
                className="min-h-[48px] py-2.5 px-4 rounded-full bg-zen-sage items-center justify-center active:bg-zen-sageHover active:scale-[0.98] shadow-xs"
                style={{ width: "100%", maxWidth: 240 }}
              >
                <Text
                  maxFontSizeMultiplier={1.25}
                  numberOfLines={1}
                  className="text-white text-sm font-semibold tracking-wide"
                >
                  Resume Practice
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="End session"
                onPress={handleConfirmExit}
                className="min-h-[48px] py-2.5 px-4 rounded-full bg-white/90 border border-zen-border/90 items-center justify-center active:bg-white active:scale-[0.98]"
                style={{ width: "100%", maxWidth: 240 }}
              >
                <Text
                  maxFontSizeMultiplier={1.25}
                  numberOfLines={1}
                  className="text-zen-charcoal text-sm font-semibold tracking-wide"
                >
                  End Practice
                </Text>
              </Pressable>
            </View>
          </View>
          </ScrollView>
        </View>
      )}

      {/* ── Completion Modal Overlay ──────────────────────────── */}
      {isCompleted && (
        <View
          className="absolute inset-0 bg-black/45 z-30"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 24,
              paddingTop: Math.max(insets.top + 16, 24),
              paddingBottom: Math.max(insets.bottom + 16, 24),
            }}
          >
          <View
            className="w-full bg-zen-cream rounded-3xl p-5 items-center border border-zen-border shadow-2xl"
            style={{ maxWidth: 340 }}
          >
            <View className="mb-3">
              <Badge color={technique.badgeColor} size={52}>
                <BotanicalGlyph
                  icon={technique.icon}
                  color={getBadgeFg(technique.badgeColor)}
                  size={26}
                />
              </Badge>
            </View>

            <Text
              className="text-zen-charcoal text-[22px] leading-7 font-semibold text-center mb-1"
              style={{ fontFamily: "serif" }}
            >
              Practice Complete
            </Text>

            <Text className="text-zen-muted text-xs text-center mb-4">
              Take a quiet moment to notice how you feel right now.
            </Text>

            {/* Session Stats */}
            <View className="w-full bg-white/95 rounded-2xl p-3.5 border border-zen-border mb-4 gap-2">
              <View className="flex-row items-center justify-between gap-3">
                <Text maxFontSizeMultiplier={1.25} className="text-zen-muted text-xs">
                  Practice Time
                </Text>
                <Text
                  maxFontSizeMultiplier={1.25}
                  numberOfLines={1}
                  className="text-zen-charcoal text-sm font-semibold text-right"
                >
                  {formatPracticeTime(elapsedSeconds)}
                </Text>
              </View>

              <View className="h-[1px] bg-zen-border/70" />

              <View className="flex-row items-center justify-between gap-3">
                <Text maxFontSizeMultiplier={1.25} className="text-zen-muted text-xs">
                  Technique
                </Text>
                <Text
                  maxFontSizeMultiplier={1.25}
                  numberOfLines={1}
                  className="text-zen-sage text-sm font-semibold flex-1 text-right"
                >
                  {technique.name}
                </Text>
              </View>
            </View>

            <View className="w-full items-center">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Finish practice"
                onPress={handleCompleteDone}
                className="min-h-[48px] py-2.5 px-4 rounded-full bg-zen-sage items-center justify-center active:bg-zen-sageHover active:scale-[0.98] shadow-xs"
                style={{ width: "100%", maxWidth: 240 }}
              >
                <Text
                  maxFontSizeMultiplier={1.25}
                  numberOfLines={1}
                  className="text-white text-sm font-semibold tracking-wide"
                >
                  Done
                </Text>
              </Pressable>
            </View>
          </View>
          </ScrollView>
        </View>
      )}
    </View>
  );
}
