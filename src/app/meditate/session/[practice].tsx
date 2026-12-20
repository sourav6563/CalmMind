import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Volume2, VolumeX } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { MeditationHalo } from "@/components/session/meditation-halo";
import { SessionScrubber } from "@/components/session/session-scrubber";
import { Badge, getBadgeFg } from "@/components/ui/badge";
import { getMeditation, MEDITATIONS } from "@/constants/techniques";
import { useHaptics } from "@/hooks/use-haptics";
import {
  buildGuidedSchedule,
  hasGuidedVoice,
  isGuidedVoiceCurrentlySpeaking,
  pauseGuidedVoice,
  playGuidedVoiceCue,
  prepareGuidedVoice,
  releaseGuidedVoice,
  resumeGuidedVoice,
  setGuidedVoiceMuted,
  stopGuidedVoiceImmediately,
  tickActiveVoiceFade,
} from "@/utils/guided-meditation-audio";
import { safeActivateKeepAwake, safeDeactivateKeepAwake } from "@/utils/keep-awake";
import { saveRecentSession } from "@/utils/recent-sessions";
import {
  duckZenMeditationSoundscape,
  fadeOutZenMeditationSoundscape,
  getZenMeditationNativePlaying,
  isZenMeditationSoundscapeActive,
  MEDITATION_AUDIO_LEVELS,
  muteZenMeditationSoundscape,
  pauseZenMeditationSoundscape,
  playClosingGong,
  playOpeningBell,
  prepareZenMeditationSoundscape,
  releaseZenMeditationSoundscape,
  resumeZenMeditationSoundscape,
  setMeditationPlaybackListener,
  setMeditationTickListener,
  startZenMeditationSoundscape,
  stopSingingBowl,
  stopZenMeditationSoundscapeImmediately,
  tickActiveMeditationFade,
  unduckZenMeditationSoundscape,
  type SoundscapeId,
} from "@/utils/zen-chime";

const MEDITATION_IMAGE = require("@/assets/images/draft-meditate-slate-mist.webp");

function formatPracticeTime(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} min`;
}

export default function ActiveMeditationSessionScreen() {
  const {
    practice: id,
    duration,
    soundscape = "mist",
    guidance = "guided",
    endingBell = "1",
  } = useLocalSearchParams<{
    practice: string;
    duration?: string;
    soundscape?: string;
    guidance?: string;
    endingBell?: string;
  }>();

  const insets = useSafeAreaInsets();
  const haptics = useHaptics();

  const meditation = getMeditation(id) ?? getMeditation("body-scan") ?? MEDITATIONS[0]; // Default to Body Scan
  const isSilentMeditation = meditation.id === "silent";
  const parsedDuration = duration ? parseInt(duration, 10) : undefined;
  const rawMinutes =
    parsedDuration && !isNaN(parsedDuration) && parsedDuration > 0 && parsedDuration <= 180
      ? parsedDuration
      : meditation.durationDefault;
  const sessionMinutes =
    meditation.id === "yoga-nidra" ? Math.max(10, rawMinutes) : rawMinutes;
  const totalSessionSeconds = sessionMinutes * 60;

  const selectedSoundscape: SoundscapeId = soundscape === "silent" ? "silent" : "mist";
  const isGuided = !isSilentMeditation && guidance !== "silent";
  const practiceStyleLabel = isGuided
    ? "Guided"
    : selectedSoundscape !== "silent"
    ? "Ambient"
    : "Bells";
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef = useRef(isMuted);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(isPaused);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);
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
  const soundscapeOwnerRef = useRef(0);
  const voiceOwnerRef = useRef(0);
  const hasStartedAudioRef = useRef(false);
  const justStartedAudioCommitRef = useRef(false);
  const remotePausedTargetRef = useRef<boolean | null>(null);
  const hasPlayedClosingBellRef = useRef(false);
  const prepAccumulatedMsRef = useRef(0);
  const prepTickRef = useRef<(() => void) | null>(null);
  const accumulatedMsRef = useRef(0);
  const tickRef = useRef<(() => void) | null>(null);
  const lastTickRunMsRef = useRef(0);
  const hasSavedRecentRef = useRef(false);
  const useGuidedVoice = isGuided && hasGuidedVoice(meditation.id);
  const useAudioFocus = selectedSoundscape !== "silent" || useGuidedVoice;
  const voiceSchedule = useMemo(
    () =>
      useGuidedVoice
        ? buildGuidedSchedule(meditation.id, sessionMinutes)
        : [],
    [useGuidedVoice, meditation.id, sessionMinutes],
  );
  const firstCueAssetRef = useRef(voiceSchedule[0]?.asset);
  useEffect(() => {
    firstCueAssetRef.current = voiceSchedule[0]?.asset;
  }, [voiceSchedule]);
  const lastTriggeredCueIdxRef = useRef(-1);
  const lastPreDuckedCueIdxRef = useRef(-1);

  // Reanimated values for smooth 3s countdown swell
  const reduceMotion = useReducedMotion();
  const prepScale = useSharedValue(1);
  const numberOpacity = useSharedValue(1);

  useEffect(() => {
    const soundscapeOwner = prepareZenMeditationSoundscape({
      sessionTitle: meditation.name,
      prewarmForeground: true,
      useAudioFocus,
    });
    const voiceOwner = prepareGuidedVoice(
      isMutedRef.current,
      useGuidedVoice ? firstCueAssetRef.current : undefined,
    );
    soundscapeOwnerRef.current = soundscapeOwner;
    voiceOwnerRef.current = voiceOwner;
    lastTriggeredCueIdxRef.current = -1;
    lastPreDuckedCueIdxRef.current = -1;
    hasPlayedClosingBellRef.current = false;
    hasSavedRecentRef.current = false;
    prepAccumulatedMsRef.current = 0;
    accumulatedMsRef.current = 0;
    return () => {
      stopGuidedVoiceImmediately(voiceOwner);
      releaseGuidedVoice(voiceOwner);
      stopZenMeditationSoundscapeImmediately(soundscapeOwner);
      releaseZenMeditationSoundscape(soundscapeOwner);
    };
  }, [meditation.id, meditation.name, useAudioFocus, useGuidedVoice]);

  // Keep screen awake during active practice; release on pause, completion, or exit
  useEffect(() => {
    const tag = "meditate-session";
    if (!isPaused && !isCompleted) {
      void safeActivateKeepAwake(tag);
    } else {
      void safeDeactivateKeepAwake(tag);
    }
    return () => {
      void safeDeactivateKeepAwake(tag);
    };
  }, [isPaused, isCompleted]);

  // Synchronize remote media controls & native playback heartbeat (keeps voice cues/bells on-time with screen off)
  useEffect(() => {
    setMeditationPlaybackListener((isPlaying) => {
      // Ignore spurious background/service-bind callbacks during the 3s prep countdown or after completion
      if (isCompletedRef.current || prepCountRef.current > 0) {
        return;
      }
      // Prevent OS audio focus gain or lockscreen play from resuming while exit confirmation is open
      if (isPlaying && showExitConfirmRef.current) {
        stopSingingBowl();
        pauseZenMeditationSoundscape({ immediate: true });
        pauseGuidedVoice({ immediate: true });
        return;
      }

      // Synchronously pause/resume ALL audio tracks right here without waiting for React
      // passive effects (which Android can throttle/delay when the screen is locked or backgrounded).
      const nextPaused = !isPlaying;
      isPausedRef.current = nextPaused;
      remotePausedTargetRef.current = nextPaused;

      if (nextPaused) {
        stopSingingBowl();
        pauseGuidedVoice({ immediate: true });
        pauseZenMeditationSoundscape({ immediate: true });
      } else if (!isMutedRef.current && hasStartedAudioRef.current && !hasPlayedClosingBellRef.current) {
        resumeGuidedVoice();
        if (isZenMeditationSoundscapeActive()) {
          resumeZenMeditationSoundscape();
        } else {
          startZenMeditationSoundscape({
            soundscape: selectedSoundscape,
            targetVolume:
              selectedSoundscape === "silent" ? 0 : MEDITATION_AUDIO_LEVELS.BASELINE,
            fadeInMs: 1200,
            sessionTitle: meditation.name,
            initiallyDucked:
              isGuidedVoiceCurrentlySpeaking() && selectedSoundscape !== "silent",
            useAudioFocus,
          });
        }
      }

      setIsPaused((prev) => {
        if (prev === nextPaused) {
          remotePausedTargetRef.current = null;
          return prev;
        }
        return nextPaused;
      });
    });
    setMeditationTickListener(() => {
      tickActiveMeditationFade();
      tickActiveVoiceFade();
      prepTickRef.current?.();
      if (Date.now() - lastTickRunMsRef.current >= 320) {
        tickRef.current?.();
      }
    });
    return () => {
      setMeditationPlaybackListener(null);
      setMeditationTickListener(null);
    };
  }, [meditation.name, selectedSoundscape, useAudioFocus]);

  // Start soundscape and ring opening bell after prep countdown
  useEffect(() => {
    if (
      !isPrepping &&
      !isPaused &&
      !isCompleted &&
      !hasStartedAudioRef.current
    ) {
      hasStartedAudioRef.current = true;
      justStartedAudioCommitRef.current = true;
      if (!hasSavedRecentRef.current) {
        hasSavedRecentRef.current = true;
        void saveRecentSession(meditation.id, "meditate");
      }
      setGuidedVoiceMuted(isMutedRef.current);
      // Authentic acoustic Tibetan singing bowl signals practitioner to close eyes
      if (!isMutedRef.current) {
        playOpeningBell();
        startZenMeditationSoundscape({
          soundscape: selectedSoundscape,
          targetVolume:
            selectedSoundscape === "silent" ? 0 : MEDITATION_AUDIO_LEVELS.BASELINE,
          // In guided sessions, settle softly into the quiet vocal bed by ~3.4s (well before
          // cue #1 speaks at 0:06) so background sound never swells right before the voice enters.
          fadeInMs: useGuidedVoice ? 3400 : 4500,
          sessionTitle: meditation.name,
          initiallyDucked: useGuidedVoice && selectedSoundscape !== "silent",
          useAudioFocus,
        });
      } else {
        stopZenMeditationSoundscapeImmediately();
      }
    }
  }, [
    isPrepping,
    isPaused,
    isCompleted,
    selectedSoundscape,
    meditation.id,
    meditation.name,
    useGuidedVoice,
    useAudioFocus,
  ]);

  // Unified pause/resume synchronization across UI buttons, lockscreen, BT headsets & phone calls
  const prevPausedRef = useRef(isPaused);
  useEffect(() => {
    if (isCompleted) {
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

    // Skip duplicate audio transition if remote notification/lockscreen listener already applied it synchronously
    if (remotePausedTargetRef.current === isPaused) {
      remotePausedTargetRef.current = null;
      return;
    }
    remotePausedTargetRef.current = null;

    if (isPaused) {
      stopSingingBowl();
      pauseGuidedVoice();
      pauseZenMeditationSoundscape();
    } else if (isPrepping) {
      if (isZenMeditationSoundscapeActive()) {
        resumeZenMeditationSoundscape();
      }
    } else {
      resumeGuidedVoice();
      if (!isMuted && hasStartedAudioRef.current && !hasPlayedClosingBellRef.current) {
        if (isZenMeditationSoundscapeActive()) {
          resumeZenMeditationSoundscape();
        } else {
          startZenMeditationSoundscape({
            soundscape: selectedSoundscape,
            targetVolume:
              selectedSoundscape === "silent" ? 0 : MEDITATION_AUDIO_LEVELS.BASELINE,
            fadeInMs: 1200,
            sessionTitle: meditation.name,
            initiallyDucked:
              isGuidedVoiceCurrentlySpeaking() && selectedSoundscape !== "silent",
            useAudioFocus,
          });
        }
      }
    }
  }, [isPaused, isPrepping, isCompleted, isMuted, selectedSoundscape, meditation.name, useAudioFocus]);

  // Unified mute synchronization (safe against toggling while prepping or paused)
  const prevMutedRef = useRef(isMuted);
  useEffect(() => {
    if (isPrepping || isCompleted) {
      prevMutedRef.current = isMuted;
      return;
    }
    if (prevMutedRef.current === isMuted) return;
    prevMutedRef.current = isMuted;

    setGuidedVoiceMuted(isMuted);
    if (isMuted) {
      stopSingingBowl();
      muteZenMeditationSoundscape(150);
    } else if (!isPaused && !hasPlayedClosingBellRef.current) {
      startZenMeditationSoundscape({
        soundscape: selectedSoundscape,
        targetVolume:
          selectedSoundscape === "silent" ? 0 : MEDITATION_AUDIO_LEVELS.BASELINE,
        fadeInMs: 1500,
        sessionTitle: meditation.name,
        initiallyDucked:
          isGuidedVoiceCurrentlySpeaking() && selectedSoundscape !== "silent",
        useAudioFocus,
      });
    }
  }, [isMuted, isPrepping, isPaused, isCompleted, selectedSoundscape, meditation.name, useAudioFocus]);

  // Continuous 3s expansive swell on the prep disk (single silky curve across pause/resume)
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

  // Drift-free 3s prep countdown synced with native playback heartbeat (advances cleanly even if locked at 0.1s)
  useEffect(() => {
    if (!isPrepping || isPaused) return;

    const runStartedAt = Date.now();
    let finishedPrep = false;

    const checkPrep = () => {
      if (finishedPrep) return;
      const totalPrepMs = prepAccumulatedMsRef.current + (Date.now() - runStartedAt);
      const nextCount = Math.max(0, 3 - Math.floor(totalPrepMs / 1000));
      if (nextCount === 0) {
        finishedPrep = true;
        prepTickRef.current = null;
        clearInterval(interval);
        setPrepCount(0);
        return;
      }
      setPrepCount((prev) => (prev === nextCount ? prev : nextCount));
    };

    prepTickRef.current = checkPrep;
    const interval = setInterval(checkPrep, 250);
    return () => {
      prepTickRef.current = null;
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

  // Robust guided voice cue trigger (idempotent, callable by timers or background ticks)
  const triggerVoiceCue = useCallback(
    (idx: number) => {
      if (isPausedRef.current || isCompletedRef.current || prepCountRef.current > 0) return;
      if (idx <= lastTriggeredCueIdxRef.current) return;
      const cue = voiceSchedule[idx];
      if (!cue) return;
      lastTriggeredCueIdxRef.current = idx;
      if (lastPreDuckedCueIdxRef.current < idx) {
        lastPreDuckedCueIdxRef.current = idx;
      }

      const nextCue = voiceSchedule[idx + 1];
      const silenceAfterCueSec = nextCue
        ? nextCue.atSecond - (cue.atSecond + cue.durationSec)
        : totalSessionSeconds - 8 - (cue.atSecond + cue.durationSec);

      playGuidedVoiceCue(cue, {
        isMuted: isMutedRef.current,
        onStart: () => {
          if (selectedSoundscape !== "silent") {
            duckZenMeditationSoundscape(MEDITATION_AUDIO_LEVELS.DUCKED, 1400);
          }
        },
        onFinish: () => {
          // Only swell into the open stillness bed when there is an actual silent rest
          // gap (>= 6s) before the next voice or closing fadeout; avoid seesaw pumping.
          // Enable slow living breath wave during extended quiet pauses (>= 45s).
          if (selectedSoundscape !== "silent" && silenceAfterCueSec >= 6) {
            unduckZenMeditationSoundscape(
              MEDITATION_AUDIO_LEVELS.BASELINE,
              4500,
              silenceAfterCueSec >= 45,
            );
          }
        },
      });
    },
    [voiceSchedule, selectedSoundscape, totalSessionSeconds],
  );

  // Trigger scheduled modular guided voice cues & sync halo text when screen is active
  useEffect(() => {
    if (
      !useGuidedVoice ||
      isPrepping ||
      isPaused ||
      isCompleted ||
      elapsedSeconds >= totalSessionSeconds - 8
    ) {
      return;
    }

    const nextIdx = lastTriggeredCueIdxRef.current + 1;
    const cue = voiceSchedule[nextIdx];
    if (!cue || elapsedSeconds < cue.atSecond) return;

    triggerVoiceCue(nextIdx);
  }, [
    useGuidedVoice,
    isPrepping,
    isPaused,
    isCompleted,
    elapsedSeconds,
    totalSessionSeconds,
    voiceSchedule,
    triggerVoiceCue,
  ]);

  // Drift-free wall-clock session timer + proactive background timeout scheduler
  useEffect(() => {
    if (isPaused || isPrepping || isCompleted) return;

    const runStartedAt = Date.now();
    let completedInThisRun = false;
    const currentBaseMs = accumulatedMsRef.current;
    const scheduledTimeouts: ReturnType<typeof setTimeout>[] = [];

    // 1. Proactive native timeouts for upcoming voice cues (ensures background firing)
    //    plus a gentle 1.4s pre-duck ahead of each voice cue so music welcomes the voice smoothly.
    if (useGuidedVoice) {
      voiceSchedule.forEach((cue, idx) => {
        if (idx > lastTriggeredCueIdxRef.current) {
          const cueTargetMs = cue.atSecond * 1000;
          const delayMs = Math.max(0, cueTargetMs - currentBaseMs);
          if (selectedSoundscape !== "silent" && delayMs >= 400) {
            const preDuckDelay = Math.max(0, delayMs - 1400);
            const tDuck = setTimeout(() => {
              if (
                !isPausedRef.current &&
                !isCompletedRef.current &&
                !isMutedRef.current &&
                !hasPlayedClosingBellRef.current &&
                idx > lastTriggeredCueIdxRef.current &&
                idx > lastPreDuckedCueIdxRef.current
              ) {
                lastPreDuckedCueIdxRef.current = idx;
                duckZenMeditationSoundscape(MEDITATION_AUDIO_LEVELS.DUCKED, 1400);
              }
            }, preDuckDelay);
            scheduledTimeouts.push(tDuck);
          }
          const t = setTimeout(() => {
            if (!isPausedRef.current && !isCompletedRef.current) {
              triggerVoiceCue(idx);
            }
          }, delayMs);
          scheduledTimeouts.push(t);
        }
      });
    }

    // 2. Proactive native timeout for the closing bell (totalSessionSeconds - 5)
    if (totalSessionSeconds >= 10 && !hasPlayedClosingBellRef.current) {
      const bellTargetMs = (totalSessionSeconds - 5) * 1000;
      const bellDelayMs = Math.max(0, bellTargetMs - currentBaseMs);
      const t = setTimeout(() => {
        if (!isPausedRef.current && !isCompletedRef.current && !hasPlayedClosingBellRef.current) {
          hasPlayedClosingBellRef.current = true;
          fadeOutZenMeditationSoundscape(4200, false);
          if (endingBell !== "0" && !isMutedRef.current) {
            playClosingGong();
          }
        }
      }, bellDelayMs);
      scheduledTimeouts.push(t);
    }

    const completeSession = () => {
      if (!completedInThisRun) {
        completedInThisRun = true;
        tickRef.current = null;
        clearInterval(timer);
        scheduledTimeouts.forEach(clearTimeout);
        haptics.done();
        stopGuidedVoiceImmediately();
        stopZenMeditationSoundscapeImmediately();
        if (!hasPlayedClosingBellRef.current && endingBell !== "0" && !isMutedRef.current) {
          hasPlayedClosingBellRef.current = true;
          playClosingGong();
        }
        setElapsedSeconds(totalSessionSeconds);
        setIsCompleted(true);
      }
    };

    // 3. Proactive native timeout for session completion (ensures background firing & drift immunity)
    const completionTargetMs = totalSessionSeconds * 1000;
    const completionDelayMs = Math.max(0, completionTargetMs - currentBaseMs);
    const completionTimeout = setTimeout(() => {
      if (!isPausedRef.current && !isCompletedRef.current) {
        completeSession();
      }
    }, completionDelayMs);
    scheduledTimeouts.push(completionTimeout);

    // 4. Wall-clock interval polling (keeps UI state synchronized and catches up on wake)
    const tick = () => {
      if (isPausedRef.current || isCompletedRef.current || prepCountRef.current > 0) return;
      lastTickRunMsRef.current = Date.now();
      const totalMs = accumulatedMsRef.current + (Date.now() - runStartedAt);
      const nextSeconds = Math.floor(totalMs / 1000);

      // Verify pre-ducking & voice cue triggers directly inside tick() (screen-off Doze resilience)
      if (useGuidedVoice) {
        let latestDueIdx = -1;
        for (let i = 0; i < voiceSchedule.length; i++) {
          if (nextSeconds >= voiceSchedule[i].atSecond) {
            latestDueIdx = i;
          } else {
            break;
          }
        }
        const upcomingIdx = Math.max(latestDueIdx + 1, lastTriggeredCueIdxRef.current + 1);
        const upcomingCue = voiceSchedule[upcomingIdx];
        if (
          upcomingCue &&
          upcomingIdx > lastPreDuckedCueIdxRef.current &&
          totalMs >= upcomingCue.atSecond * 1000 - 1500 &&
          nextSeconds < totalSessionSeconds - 6
        ) {
          lastPreDuckedCueIdxRef.current = upcomingIdx;
          if (selectedSoundscape !== "silent" && !isMutedRef.current) {
            duckZenMeditationSoundscape(MEDITATION_AUDIO_LEVELS.DUCKED, 1400);
          }
        }
        if (latestDueIdx > lastTriggeredCueIdxRef.current) {
          if (nextSeconds < totalSessionSeconds - 8) {
            // If multiple cues passed during sleep, advance pointer to only play the latest relevant cue
            lastTriggeredCueIdxRef.current = latestDueIdx - 1;
            triggerVoiceCue(latestDueIdx);
          } else {
            // Past cutoff window: skip missed cues cleanly so they never collide with the closing bell
            lastTriggeredCueIdxRef.current = latestDueIdx;
          }
        }
      }

      // 5 seconds before completion, gently ring closing bowl and dissolve ambient
      if (
        !hasPlayedClosingBellRef.current &&
        totalSessionSeconds >= 10 &&
        nextSeconds >= totalSessionSeconds - 5
      ) {
        hasPlayedClosingBellRef.current = true;
        fadeOutZenMeditationSoundscape(4200, false);
        if (endingBell !== "0" && !isMutedRef.current) {
          playClosingGong();
        }
      }

      if (nextSeconds >= totalSessionSeconds) {
        completeSession();
        return;
      }

      setElapsedSeconds((prev) => (prev === nextSeconds ? prev : nextSeconds));
    };

    tickRef.current = tick;
    const timer = setInterval(tick, 500);
    return () => {
      tickRef.current = null;
      clearInterval(timer);
      scheduledTimeouts.forEach(clearTimeout);
      if (!completedInThisRun) {
        accumulatedMsRef.current += Date.now() - runStartedAt;
      }
    };
  }, [
    isPaused,
    isPrepping,
    isCompleted,
    totalSessionSeconds,
    haptics,
    endingBell,
    useGuidedVoice,
    voiceSchedule,
    triggerVoiceCue,
    selectedSoundscape,
  ]);

  // Immediately resync wall-clock elapsed time, pending fades, and native play/pause truth on wake
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        tickActiveMeditationFade();
        tickActiveVoiceFade();

        if (
          hasStartedAudioRef.current &&
          prepCountRef.current === 0 &&
          !isCompletedRef.current &&
          !isMutedRef.current &&
          !hasPlayedClosingBellRef.current &&
          isZenMeditationSoundscapeActive()
        ) {
          const nativePlaying = getZenMeditationNativePlaying();
          if (nativePlaying === true && isPausedRef.current) {
            // Re-enforce pause if OS resumed native player behind a paused UI/exit dialog
            pauseZenMeditationSoundscape({ immediate: true });
            pauseGuidedVoice({ immediate: true });
          } else if (nativePlaying === false && !isPausedRef.current) {
            // Reconcile UI + voice if notification/OS paused native player while backgrounded
            isPausedRef.current = true;
            remotePausedTargetRef.current = true;
            stopSingingBowl();
            pauseGuidedVoice({ immediate: true });
            pauseZenMeditationSoundscape({ immediate: true });
            setIsPaused(true);
          }
        }

        prepTickRef.current?.();
        tickRef.current?.();
      }
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const handleToggleSound = () => {
    haptics.tick();
    setIsMuted((prev) => !prev);
  };

  const handleTogglePause = () => {
    if (isPrepping) return;
    remotePausedTargetRef.current = null;
    setIsPaused((prev) => !prev);
  };

  const safeGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/meditate");
    }
  }, []);

  const handleClose = useCallback(() => {
    haptics.tick();
    if (isCompleted) {
      safeGoBack();
      return;
    }
    // Always pause practice and show confirmation dialog whenever user tries to exit
    remotePausedTargetRef.current = null;
    setIsPaused(true);
    setShowExitConfirm(true);
  }, [haptics, isCompleted, safeGoBack, setIsPaused, setShowExitConfirm]);

  const handleResumePractice = useCallback(() => {
    haptics.tick();
    remotePausedTargetRef.current = null;
    setShowExitConfirm(false);
    setIsPaused(false);
  }, [haptics, setIsPaused, setShowExitConfirm]);

  const handleConfirmExit = () => {
    haptics.tick();
    stopSingingBowl();
    stopGuidedVoiceImmediately(voiceOwnerRef.current);
    stopZenMeditationSoundscapeImmediately(soundscapeOwnerRef.current);
    setShowExitConfirm(false);
    safeGoBack();
  };

  const handleCompleteDone = () => {
    haptics.tick();
    stopSingingBowl();
    stopGuidedVoiceImmediately(voiceOwnerRef.current);
    stopZenMeditationSoundscapeImmediately(soundscapeOwnerRef.current);
    safeGoBack();
  };

  const handleSkipPrep = () => {
    haptics.tick();
    cancelAnimation(prepScale);
    setPrepCount(0);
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
      onBackPress
    );
    return () => subscription.remove();
  }, [isCompleted, showExitConfirm, handleClose, handleResumePractice]);

  return (
    <View
      className="flex-1 bg-zen-cream relative"
      style={{ flex: 1, backgroundColor: "#F7F5EE", position: "relative" }}
    >
      <StatusBar style="dark" />

      {/* ── Background Twilight Artwork ── */}
      <Image
        source={MEDITATION_IMAGE}
        style={{ width: "100%", height: "100%", position: "absolute" }}
        contentFit="cover"
        contentPosition="center"
        priority="high"
      />

      {/* Soft Top Edge Whisper (Preserves full pastel watercolor clarity) */}
      <LinearGradient
        colors={["rgba(247, 245, 238, 0.18)", "transparent"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 90 }}
        pointerEvents="none"
      />

      {/* Soft Bottom Edge Whisper (Light contrast for pause indicator without muddying ridges) */}
      <LinearGradient
        colors={["transparent", "rgba(247, 245, 238, 0.12)"]}
        style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 90 }}
        pointerEvents="none"
      />

      {/* ── Top Bar ───────────────────────────────────────────── */}
      <View
        className="px-6 flex-row items-center justify-between z-10 w-full self-center"
        style={{ paddingTop: insets.top + 12, maxWidth: 600 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isMuted ? "Unmute sound" : "Mute sound"}
          hitSlop={8}
          onPress={handleToggleSound}
          className="w-11 h-11 rounded-full bg-white/85 border border-zen-border/80 items-center justify-center active:scale-95 shadow-2xs"
        >
          {isMuted ? (
            <VolumeX size={15} color="#6B7068" />
          ) : (
            <Volume2 size={15} color="#4E7158" />
          )}
        </Pressable>

        <View className="flex-1 px-2 items-center">
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            maxFontSizeMultiplier={1.2}
            className="text-zen-charcoal text-lg font-semibold tracking-wide text-center"
            style={{ fontFamily: "serif" }}
          >
            {meditation.name}
          </Text>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            className="text-zen-sage text-xs font-semibold mt-0.5"
          >
            {sessionMinutes} min · {practiceStyleLabel}
          </Text>
        </View>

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

      {/* ── Center Stage: Settling Countdown or Halo ───────────── */}
      <View className="flex-1 items-center justify-center px-6 z-10">
        {isPrepping ? (
          <View className="items-center justify-center gap-3">
            {/* Animated Pulsing Countdown Disk (Clean Round Geometry, Matching Breathe Section) */}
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
          <MeditationHalo
            currentPrompt={
              elapsedSeconds < 10 ? "Close your eyes" : "Rest in stillness"
            }
            secondsLeft={Math.max(0, totalSessionSeconds - elapsedSeconds)}
            isPaused={isPaused}
            isMinimal={!isGuided}
          />
        )}
      </View>

      {/* ── Bottom Scrubber Controls ─────────────────────────── */}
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
              <Badge color={meditation.badgeColor} size={46}>
                <BotanicalGlyph
                  icon={meditation.icon}
                  color={getBadgeFg(meditation.badgeColor)}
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
              <Badge color={meditation.badgeColor} size={52}>
                <BotanicalGlyph
                  icon={meditation.icon}
                  color={getBadgeFg(meditation.badgeColor)}
                  size={26}
                />
              </Badge>
            </View>

            <Text
              className="text-zen-charcoal text-[22px] leading-7 font-semibold text-center mb-1"
              style={{ fontFamily: "serif" }}
            >
              Meditation Complete
            </Text>

            <Text className="text-zen-muted text-xs text-center mb-4">
              Take a quiet moment to notice the stillness within.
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
                  Practice
                </Text>
                <Text
                  maxFontSizeMultiplier={1.25}
                  numberOfLines={1}
                  className="text-zen-sage text-sm font-semibold flex-1 text-right"
                >
                  {meditation.name}
                </Text>
              </View>

              <View className="h-[1px] bg-zen-border/70" />

              <View className="flex-row items-center justify-between gap-3">
                <Text maxFontSizeMultiplier={1.25} className="text-zen-muted text-xs">
                  Style
                </Text>
                <Text
                  maxFontSizeMultiplier={1.25}
                  numberOfLines={1}
                  className="text-zen-charcoal text-sm font-medium text-right"
                >
                  {practiceStyleLabel}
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
