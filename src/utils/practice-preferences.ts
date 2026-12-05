import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getMeditation, getTechnique, MEDITATIONS, TECHNIQUES } from '@/constants/techniques';

const MEDITATE_PREF_PREFIX = '@calmmind/pref_meditate_';
const BREATHE_PREF_PREFIX = '@calmmind/pref_breathe_';

const DEFAULT_MEDITATE_DURATIONS = [5, 10, 15, 20];
const DEFAULT_BREATHE_CYCLES = [2, 4, 8, 0];

export type MeditateAudioStyle = 'guided' | 'ambient' | 'silent';

export type MeditatePreference = {
  duration: number;
  audioStyle: MeditateAudioStyle;
};

export type BreathePreference = {
  cycles: number;
  soundEnabled: boolean;
};

export type SavedPracticeTiming = {
  minutes: number | null;
  isOpenFlow: boolean;
};

/**
 * Reads the user's validated saved duration (or Open Flow) for a given practice.
 * Returns null if no custom preference has been saved yet.
 */
export async function getSavedPracticeTiming(
  id: string,
  mode: 'breathe' | 'meditate',
): Promise<SavedPracticeTiming | null> {
  try {
    if (mode === 'breathe') {
      const technique = getTechnique(id) ?? TECHNIQUES[0];
      const raw = await AsyncStorage.getItem(`${BREATHE_PREF_PREFIX}${technique.id}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<BreathePreference>;
      if (
        typeof parsed.cycles !== 'number' ||
        !technique.cycleOptions.includes(parsed.cycles)
      ) {
        return null;
      }
      if (parsed.cycles === 0) {
        return { minutes: null, isOpenFlow: true };
      }
      const cycleSeconds = technique.phases.reduce((sum, p) => sum + p.seconds, 0);
      const minutes = Math.max(1, Math.round((cycleSeconds * parsed.cycles) / 60));
      return { minutes, isOpenFlow: false };
    }

    const meditation = getMeditation(id) ?? getMeditation('body-scan') ?? MEDITATIONS[0];
    const raw = await AsyncStorage.getItem(`${MEDITATE_PREF_PREFIX}${meditation.id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MeditatePreference>;
    if (
      typeof parsed.duration !== 'number' ||
      !meditation.durations.includes(parsed.duration)
    ) {
      return null;
    }
    return { minutes: parsed.duration, isOpenFlow: false };
  } catch {
    return null;
  }
}

/**
 * Persistently remembers the user's last selected duration and audio style for each meditation.
 * First-time users smoothly receive the curated default (e.g. 5m sitting / 10m Yoga Nidra).
 * Returning users see their last selected settings already active for effortless, zero-friction starts.
 */
export function useMeditatePreference(
  practiceId: string,
  defaultDuration: number,
  defaultAudioStyle: MeditateAudioStyle,
  availableDurations: number[] = DEFAULT_MEDITATE_DURATIONS,
) {
  const availableKey = availableDurations.join(',');
  const validDurations = useMemo(
    () =>
      availableKey
        .split(',')
        .filter((s) => s.length > 0)
        .map(Number)
        .filter((n) => !Number.isNaN(n)),
    [availableKey],
  );

  const [selectedDuration, setSelectedDurationState] = useState<number>(defaultDuration);
  const [audioStyle, setAudioStyleState] = useState<MeditateAudioStyle>(defaultAudioStyle);
  const [isLoaded, setIsLoaded] = useState(false);

  const stateRef = useRef<{
    id: string;
    duration: number;
    audioStyle: MeditateAudioStyle;
    dirtyDuration: boolean;
    dirtyAudioStyle: boolean;
  }>({
    id: practiceId,
    duration: defaultDuration,
    audioStyle: defaultAudioStyle,
    dirtyDuration: false,
    dirtyAudioStyle: false,
  });

  // Load saved preference on mount / practiceId change without clobbering user interactions
  useEffect(() => {
    let isMounted = true;

    if (stateRef.current.id !== practiceId) {
      stateRef.current = {
        id: practiceId,
        duration: defaultDuration,
        audioStyle: defaultAudioStyle,
        dirtyDuration: false,
        dirtyAudioStyle: false,
      };
      setSelectedDurationState(defaultDuration);
      setAudioStyleState(defaultAudioStyle);
      setIsLoaded(false);
    }

    const loadPref = async () => {
      try {
        const raw = await AsyncStorage.getItem(`${MEDITATE_PREF_PREFIX}${practiceId}`);
        if (raw && isMounted && stateRef.current.id === practiceId) {
          const parsed = JSON.parse(raw) as Partial<MeditatePreference>;
          if (
            !stateRef.current.dirtyDuration &&
            typeof parsed.duration === 'number' &&
            validDurations.includes(parsed.duration)
          ) {
            stateRef.current.duration = parsed.duration;
            setSelectedDurationState(parsed.duration);
          }
          if (
            !stateRef.current.dirtyAudioStyle &&
            (parsed.audioStyle === 'guided' ||
              parsed.audioStyle === 'ambient' ||
              parsed.audioStyle === 'silent')
          ) {
            // For silent meditation, only allow 'silent' or 'ambient'
            const nextStyle =
              practiceId === 'silent' && parsed.audioStyle === 'guided'
                ? 'silent'
                : parsed.audioStyle;
            stateRef.current.audioStyle = nextStyle;
            setAudioStyleState(nextStyle);
          }
        }
      } catch {
        // Fall back gracefully to defaults on any storage error
      } finally {
        if (isMounted && stateRef.current.id === practiceId) {
          setIsLoaded(true);
        }
      }
    };

    void loadPref();
    return () => {
      isMounted = false;
    };
  }, [practiceId, defaultDuration, defaultAudioStyle, validDurations]);

  // Persist duration change using authoritative ref so rapid consecutive updates never drop fields
  const setDuration = useCallback(
    (duration: number) => {
      stateRef.current.duration = duration;
      stateRef.current.dirtyDuration = true;
      setSelectedDurationState(duration);
      void AsyncStorage.setItem(
        `${MEDITATE_PREF_PREFIX}${practiceId}`,
        JSON.stringify({ duration, audioStyle: stateRef.current.audioStyle }),
      ).catch(() => {});
    },
    [practiceId],
  );

  // Persist audio style change using authoritative ref
  const setAudioStyle = useCallback(
    (style: MeditateAudioStyle) => {
      stateRef.current.audioStyle = style;
      stateRef.current.dirtyAudioStyle = true;
      setAudioStyleState(style);
      void AsyncStorage.setItem(
        `${MEDITATE_PREF_PREFIX}${practiceId}`,
        JSON.stringify({ duration: stateRef.current.duration, audioStyle: style }),
      ).catch(() => {});
    },
    [practiceId],
  );

  return {
    selectedDuration,
    setDuration,
    audioStyle,
    setAudioStyle,
    isLoaded,
  };
}

/**
 * Persistently remembers the user's last selected cycles and sound preference for each breathing technique.
 */
export function useBreathePreference(
  techniqueId: string,
  defaultCycles: number,
  defaultSoundEnabled = true,
  availableCycles: number[] = DEFAULT_BREATHE_CYCLES,
) {
  const availableKey = availableCycles.join(',');
  const validCycles = useMemo(
    () =>
      availableKey
        .split(',')
        .filter((s) => s.length > 0)
        .map(Number)
        .filter((n) => !Number.isNaN(n)),
    [availableKey],
  );

  const [selectedCycles, setSelectedCyclesState] = useState<number>(defaultCycles);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(defaultSoundEnabled);
  const [isLoaded, setIsLoaded] = useState(false);

  const stateRef = useRef<{
    id: string;
    cycles: number;
    soundEnabled: boolean;
    dirtyCycles: boolean;
    dirtySound: boolean;
  }>({
    id: techniqueId,
    cycles: defaultCycles,
    soundEnabled: defaultSoundEnabled,
    dirtyCycles: false,
    dirtySound: false,
  });

  useEffect(() => {
    let isMounted = true;

    if (stateRef.current.id !== techniqueId) {
      stateRef.current = {
        id: techniqueId,
        cycles: defaultCycles,
        soundEnabled: defaultSoundEnabled,
        dirtyCycles: false,
        dirtySound: false,
      };
      setSelectedCyclesState(defaultCycles);
      setSoundEnabledState(defaultSoundEnabled);
      setIsLoaded(false);
    }

    const loadPref = async () => {
      try {
        const raw = await AsyncStorage.getItem(`${BREATHE_PREF_PREFIX}${techniqueId}`);
        if (raw && isMounted && stateRef.current.id === techniqueId) {
          const parsed = JSON.parse(raw) as Partial<BreathePreference>;
          if (
            !stateRef.current.dirtyCycles &&
            typeof parsed.cycles === 'number' &&
            validCycles.includes(parsed.cycles)
          ) {
            stateRef.current.cycles = parsed.cycles;
            setSelectedCyclesState(parsed.cycles);
          }
          if (!stateRef.current.dirtySound && typeof parsed.soundEnabled === 'boolean') {
            stateRef.current.soundEnabled = parsed.soundEnabled;
            setSoundEnabledState(parsed.soundEnabled);
          }
        }
      } catch {
        // Fall back gracefully to defaults
      } finally {
        if (isMounted && stateRef.current.id === techniqueId) {
          setIsLoaded(true);
        }
      }
    };

    void loadPref();
    return () => {
      isMounted = false;
    };
  }, [techniqueId, defaultCycles, defaultSoundEnabled, validCycles]);

  const setCycles = useCallback(
    (cycles: number) => {
      stateRef.current.cycles = cycles;
      stateRef.current.dirtyCycles = true;
      setSelectedCyclesState(cycles);
      void AsyncStorage.setItem(
        `${BREATHE_PREF_PREFIX}${techniqueId}`,
        JSON.stringify({ cycles, soundEnabled: stateRef.current.soundEnabled }),
      ).catch(() => {});
    },
    [techniqueId],
  );

  const setSound = useCallback(
    (enabled: boolean | ((prev: boolean) => boolean)) => {
      const next =
        typeof enabled === 'function' ? enabled(stateRef.current.soundEnabled) : enabled;
      stateRef.current.soundEnabled = next;
      stateRef.current.dirtySound = true;
      setSoundEnabledState(next);
      void AsyncStorage.setItem(
        `${BREATHE_PREF_PREFIX}${techniqueId}`,
        JSON.stringify({ cycles: stateRef.current.cycles, soundEnabled: next }),
      ).catch(() => {});
    },
    [techniqueId],
  );

  return {
    selectedCycles,
    setCycles,
    soundEnabled,
    setSound,
    isLoaded,
  };
}
