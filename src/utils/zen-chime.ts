import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

/**
 * Relaxing Background Sound Engine (Native Android & iOS)
 * Exclusively plays the user's relax-sound-4.mp3 during breath techniques
 * with organic breath swell (slow, quiet 0.18 trough -> gradual rich 0.70 inhale peak -> tranquil hold -> slow exhale release),
 * absolute silence during preparation countdown, and seamless loop.
 */

const RELAX_SOUND_ASSET = require('@/assets/sounds/relax-sound-4.mp3');

// Calibrated volume levels for deep, organic breath wave (~11.8 dB dynamic depth)
// Inhale gradually swells to rich 0.70; exhale peacefully slows down to tranquil 0.18
export const ZEN_AUDIO_LEVELS = {
  SOOTHING_BASELINE: 0.35,
  INHALE_PEAK: 0.70,      // Full, rich, resonant breath peak
  EXHALE_TROUGH: 0.18,    // Soft, peaceful resting floor — gentle quiet release
  HOLD_FULL: 0.70,        // Rock-solid sustained plateau at full lung capacity
  HOLD_EMPTY: 0.18,       // Rock-solid quiet resting bed at empty lung capacity
} as const;

let soundPlayer: AudioPlayer | null = null;
let isMutedGlobal = false;
let isAudioConfigured = false;
let isSessionActive = false;
let isSlowDownActive = false;
let fadeInterval: ReturnType<typeof setInterval> | null = null;
let currentTargetVolume: number = ZEN_AUDIO_LEVELS.INHALE_PEAK;
let currentAudioVolume: number = 0;

function clearFade() {
  if (fadeInterval) {
    clearInterval(fadeInterval);
    fadeInterval = null;
  }
}

/**
 * Smoothly ramps player volume using gentle raised-cosine curves.
 * Guarantees zero abrupt jumps: slow, peaceful start and smooth gradual changes.
 */
function rampVolume(
  player: AudioPlayer,
  fromVolume: number,
  toVolume: number,
  durationMs: number,
  modeOrOnComplete?: 'slow-in' | 'slow-out' | 'inhale' | 'exhale' | 'smooth' | (() => void),
  onComplete?: () => void
) {
  clearFade();
  let mode: 'slow-in' | 'slow-out' | 'inhale' | 'exhale' | 'smooth' = 'smooth';
  let callback = onComplete;

  if (typeof modeOrOnComplete === 'function') {
    callback = modeOrOnComplete;
  } else if (typeof modeOrOnComplete === 'string') {
    mode = modeOrOnComplete;
  }

  const clampedFrom = Math.max(0, Math.min(1, fromVolume));
  const clampedTo = Math.max(0, Math.min(1, toVolume));

  if (durationMs <= 0 || Math.abs(clampedFrom - clampedTo) < 0.004) {
    player.volume = clampedTo;
    currentAudioVolume = clampedTo;
    callback?.();
    return;
  }

  // Smooth 40ms tick rate (~25 updates/sec) for silky, click-free volume envelopes
  const intervalTime = 40;
  const steps = Math.max(12, Math.floor(durationMs / intervalTime));
  let step = 0;

  player.volume = clampedFrom;
  currentAudioVolume = clampedFrom;

  fadeInterval = setInterval(() => {
    step++;
    const progress = Math.min(1, step / steps);
    let current: number;

    if (mode === 'inhale') {
      // Smooth, natural gradual swell up to Inhale peak across full duration
      const curve = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      current = clampedFrom + (clampedTo - clampedFrom) * curve;
    } else if (mode === 'exhale') {
      // Smooth gradual decrescendo / slowing down to Exhale trough
      const curve = 0.5 + 0.5 * Math.cos(Math.PI * progress);
      current = clampedTo + (clampedFrom - clampedTo) * curve;
    } else if (mode === 'slow-out') {
      // Smooth peaceful dissolution into complete silence
      const curve = 0.5 + 0.5 * Math.cos(Math.PI * progress);
      current = clampedTo + (clampedFrom - clampedTo) * curve;
    } else if (mode === 'slow-in') {
      // Organic S-curve emergence from silence
      const curve = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      current = clampedFrom + (clampedTo - clampedFrom) * curve;
    } else {
      const curve = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      current = clampedFrom + (clampedTo - clampedFrom) * curve;
    }

    const clampedCurrent = Math.max(0, Math.min(1, current));
    player.volume = clampedCurrent;
    currentAudioVolume = clampedCurrent;

    if (step >= steps) {
      clearFade();
      player.volume = clampedTo;
      currentAudioVolume = clampedTo;
      callback?.();
    }
  }, intervalTime);
}

async function configureAudioMode() {
  if (isAudioConfigured) return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });
    isAudioConfigured = true;
  } catch {
    // Ignore audio mode configuration errors gracefully
  }
}

/**
 * Pre-warms the audio mode during the preparation countdown.
 * Strictly guarantees ZERO sound playback during the 3-second countdown.
 */
export function prepareZenBreathscape() {
  try {
    void configureAudioMode();
    isSessionActive = false;
    isSlowDownActive = false;
    currentAudioVolume = 0;
    clearFade();
    if (soundPlayer) {
      soundPlayer.volume = 0;
      soundPlayer.pause();
    }
  } catch {
    // Graceful fallback
  }
}

let statusSubscription: { remove: () => void } | null = null;

function setupStatusListener(player: AudioPlayer) {
  if (statusSubscription) return;
  try {
    statusSubscription = player.addListener('playbackStatusUpdate', (status) => {
      if (!isSessionActive || isSlowDownActive) return;

      // Non-intrusive safety net: if playback finished or stalled while session is active
      if (
        status.didJustFinish ||
        (!status.playing && isSessionActive && !isMutedGlobal && !isSlowDownActive)
      ) {
        try {
          player.seekTo(0);
          player.play();
        } catch {
          // ignore
        }
      }
    });
  } catch {
    // Graceful fallback if addListener is unavailable
  }
}

/**
 * Starts the relaxing background sound slowly and gently from absolute 0.00 silence
 * when the first inhale begins (after preparation countdown concludes).
 */
export function startZenBreathscape(options?: {
  isMuted?: boolean;
  firstPhaseSeconds?: number;
}) {
  try {
    void configureAudioMode();
    isSessionActive = true;
    isMutedGlobal = !!options?.isMuted;
    isSlowDownActive = false;
    currentTargetVolume = ZEN_AUDIO_LEVELS.INHALE_PEAK;

    if (!soundPlayer) {
      soundPlayer = createAudioPlayer(RELAX_SOUND_ASSET);
    }
    soundPlayer.loop = true;
    setupStatusListener(soundPlayer);

    clearFade();

    if (isMutedGlobal) {
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
    } else {
      // Guaranteed to start at absolute 0.00 volume (complete silence)
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
      soundPlayer.seekTo(0);
      soundPlayer.play();

      // Slow, gradual fade-in across the full duration of the first inhale
      const introDurationMs = Math.max(
        2500,
        (options?.firstPhaseSeconds ?? 4) * 1000
      );
      rampVolume(
        soundPlayer,
        0,
        ZEN_AUDIO_LEVELS.INHALE_PEAK,
        introDurationMs,
        'inhale'
      );
    }
  } catch {
    // Graceful fallback
  }
}

export type BreathModulationOptions = {
  phaseLabel: string;
  durationSeconds: number;
  isHoldAfterExhale?: boolean;
};

/**
 * Dynamically modulates ambient volume to mirror the breath:
 * - Inhale: gradual, organic swell from trough up to 0.70 peak
 * - Hold: rock-solid sustained plateau without any drifting
 * - Exhale: smooth gradual decrescendo slowing down to 0.18 trough
 */
export function modulateZenBreathscapePhase({
  phaseLabel,
  durationSeconds,
  isHoldAfterExhale = false,
}: BreathModulationOptions) {
  if (!isSessionActive || isSlowDownActive || isMutedGlobal || !soundPlayer) {
    return;
  }

  // Ensure player is actively playing (auto-resumes if track was interrupted or reached end)
  if (!soundPlayer.playing && !isMutedGlobal) {
    try {
      soundPlayer.play();
    } catch {
      // ignore
    }
  }

  const durationMs = Math.max(500, durationSeconds * 1000);
  const normalized = phaseLabel.toLowerCase();

  if (normalized.includes('hold')) {
    // STILLNESS: Freeze / sustain at peak or trough without any drifting!
    const holdTarget = isHoldAfterExhale
      ? ZEN_AUDIO_LEVELS.HOLD_EMPTY
      : ZEN_AUDIO_LEVELS.HOLD_FULL;
    currentTargetVolume = holdTarget;
    // Gentle 150ms ease to target to eliminate any click/step
    rampVolume(
      soundPlayer,
      currentAudioVolume,
      holdTarget,
      150,
      'smooth'
    );
    return;
  }

  if (normalized.includes('inhale')) {
    currentTargetVolume = ZEN_AUDIO_LEVELS.INHALE_PEAK;
    rampVolume(
      soundPlayer,
      currentAudioVolume,
      ZEN_AUDIO_LEVELS.INHALE_PEAK,
      durationMs,
      'inhale'
    );
  } else if (normalized.includes('exhale')) {
    currentTargetVolume = ZEN_AUDIO_LEVELS.EXHALE_TROUGH;
    rampVolume(
      soundPlayer,
      currentAudioVolume,
      ZEN_AUDIO_LEVELS.EXHALE_TROUGH,
      durationMs,
      'exhale'
    );
  }
}

/**
 * Pauses background sound with a soft 300ms fade-out.
 */
export function pauseZenBreathscape() {
  try {
    if (soundPlayer && isSessionActive) {
      rampVolume(soundPlayer, currentAudioVolume, 0, 300, 'slow-out', () => {
        soundPlayer?.pause();
      });
    }
  } catch {
    // Graceful fallback
  }
}

/**
 * Resumes background sound with a soft 1.0-second fade back to the current phase target.
 */
export function resumeZenBreathscape() {
  try {
    if (soundPlayer && isSessionActive && !isMutedGlobal) {
      soundPlayer.play();
      rampVolume(soundPlayer, currentAudioVolume, currentTargetVolume, 1000, 'inhale');
    }
  } catch {
    // Graceful fallback
  }
}

/**
 * Toggles or updates mute state with smooth volume transitions.
 */
export function setZenBreathscapeMuted(isMuted: boolean) {
  isMutedGlobal = isMuted;
  try {
    if (soundPlayer && isSessionActive) {
      if (isMuted) {
        rampVolume(soundPlayer, currentAudioVolume, 0, 250, 'slow-out', () => {
          soundPlayer?.pause();
        });
      } else {
        soundPlayer.play();
        rampVolume(soundPlayer, currentAudioVolume, currentTargetVolume, 1000, 'inhale');
      }
    }
  } catch {
    // Graceful fallback
  }
}

/**
 * Smoothly and progressively dissolves the background sound to complete silence
 * during the final breathing phase leading right up to session completion.
 */
export function slowDownZenBreathscape(
  durationMs: number = 3500,
  onComplete?: () => void
) {
  isSlowDownActive = true;
  try {
    if (soundPlayer && isSessionActive && !isMutedGlobal) {
      const dissolveDuration = Math.max(3000, durationMs);
      rampVolume(
        soundPlayer,
        currentAudioVolume,
        0,
        dissolveDuration,
        'slow-out',
        () => {
          soundPlayer?.pause();
          onComplete?.();
        }
      );
    } else {
      onComplete?.();
    }
  } catch {
    onComplete?.();
  }
}

/**
 * Alias for backward compatibility.
 */
export const slowDownAndStopZenBreathscape = slowDownZenBreathscape;

/**
 * Immediately silences and halts the background sound with 0 latency.
 * Guaranteed zero audio playing when the completion popup appears.
 */
export function stopZenBreathscapeImmediately() {
  clearFade();
  isSessionActive = false;
  isSlowDownActive = false;
  try {
    if (soundPlayer) {
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
      soundPlayer.pause();
    }
  } catch {
    // Graceful fallback
  }
}

/**
 * Graceful completion stop alias.
 */
export function playClosingGong() {
  stopZenBreathscapeImmediately();
}

/**
 * Releases native audio player to free memory when leaving the session screen.
 */
export function releaseZenBreathscape() {
  clearFade();
  isSessionActive = false;
  isSlowDownActive = false;
  if (statusSubscription) {
    try {
      statusSubscription.remove();
    } catch {
      // ignore
    }
    statusSubscription = null;
  }
  if (soundPlayer) {
    try {
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
      soundPlayer.pause();
      soundPlayer.release();
    } catch {
      // ignore
    }
    soundPlayer = null;
  }
}

// Clean no-ops to eliminate any extra synthetic sound effects
export function playBreathWave(_phase?: 'inhale' | 'hold' | 'exhale') {}
export function playOpeningBell() {}
export function playZenChime(_type?: string) {}
export const releaseZenChimes = releaseZenBreathscape;
