import { Asset } from 'expo-asset';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

function canUseLockScreenControls(): boolean {
  // Lock screen media controls require custom foreground service declarations in AndroidManifest.xml,
  // which are only compiled into standalone APKs/AABs and bare/development builds.
  // In Expo Go (StoreClient), binding to AudioControlsService fails because Expo Go's pre-compiled manifest
  // does not contain the project's config plugins, causing "service binding failed" logs.
  const isExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo';
  return !isExpoGo;
}

/**
 * Relaxing Background Sound Engine (Native Android & iOS)
 * Plays the RMS-stabilized seamless breath-ambient.mp3 bed during breath techniques,
 * modulated with a gentle symmetric cosine S-curve across a soft 6.9 dB
 * equal-dB range (0.09 resting floor <-> 0.20 inhale peak, steady Hold plateaus).
 */

const BREATH_AMBIENT_ASSET = require('../../assets/sounds/breath-ambient.mp3');
const MEDITATION_SOUND_ASSET = require('../../assets/sounds/meditation-ambient.mp3');
const SINGING_BOWL_ASSET = require('../../assets/sounds/singing-bowl.mp3');
const MEDIA_ARTWORK_ASSET = require('../../assets/images/media-artwork.png');

let cachedLockScreenArtworkUrl: string | null = null;
let lockScreenArtworkPromise: Promise<string | null> | null = null;

function isSupportedArtworkUrl(uri?: string | null): uri is string {
  return !!uri && /^(file|https?):\/\//i.test(uri);
}

/**
 * Resolves the bundled media cover image to a local `file://` (or `http(s)://` in dev) URL
 * so `expo-audio`'s native Android `URL(artworkUrl)` parser works 100% offline in release APKs.
 */
async function ensureLockScreenArtworkUrl(): Promise<string | null> {
  if (cachedLockScreenArtworkUrl) return cachedLockScreenArtworkUrl;
  if (lockScreenArtworkPromise) return lockScreenArtworkPromise;

  lockScreenArtworkPromise = (async () => {
    try {
      const moduleAsset = Asset.fromModule(MEDIA_ARTWORK_ASSET);
      if (!moduleAsset.downloaded) {
        await moduleAsset.downloadAsync();
      }
      const initialCandidate = moduleAsset.localUri ?? moduleAsset.uri;
      if (isSupportedArtworkUrl(initialCandidate)) {
        cachedLockScreenArtworkUrl = initialCandidate;
        return initialCandidate;
      }

      // On Android release APKs, Asset.fromModule marks bundled drawable names
      // (e.g. "assets_images_mediaartwork") as downloaded without a file:// scheme.
      // A fresh Asset instance forces native extraction into app cache as file://.
      if (moduleAsset.uri) {
        const cacheAsset = new Asset({
          name: moduleAsset.name,
          type: moduleAsset.type,
          hash: moduleAsset.hash,
          uri: moduleAsset.uri,
          width: moduleAsset.width,
          height: moduleAsset.height,
        });
        await cacheAsset.downloadAsync();
        const extractedCandidate = cacheAsset.localUri ?? cacheAsset.uri;
        if (isSupportedArtworkUrl(extractedCandidate)) {
          cachedLockScreenArtworkUrl = extractedCandidate;
          return extractedCandidate;
        }
      }
    } catch {
      // Artwork is visual enhancement only; never block playback if unavailable
    }
    return null;
  })().finally(() => {
    lockScreenArtworkPromise = null;
  });

  return lockScreenArtworkPromise;
}

/**
 * Pre-warms audio mode and the local `file://` lockscreen artwork cache early at app startup
 * so native audio session setup never delays the first practice session.
 */
export function prewarmZenAudioAssets() {
  void configureAudioMode();
  void ensureLockScreenArtworkUrl();
}

function buildLockScreenMetadata(title: string, artworkUrl?: string | null) {
  return {
    title,
    artist: 'CalmMind',
    ...(artworkUrl ? { artworkUrl } : {}),
  };
}

function activatePlayerForLockScreen(
  player: AudioPlayer,
  title: string,
  isStillActive: () => boolean
) {
  if (!canUseLockScreenControls()) return;
  const artworkUrl = cachedLockScreenArtworkUrl;
  player.setActiveForLockScreen(
    true,
    buildLockScreenMetadata(title, artworkUrl),
    {
      showSeekForward: false,
      showSeekBackward: false,
      isLiveStream: true,
    }
  );
  if (!artworkUrl) {
    void ensureLockScreenArtworkUrl().then((resolvedUrl) => {
      if (!resolvedUrl || !isStillActive() || !canUseLockScreenControls()) return;
      try {
        player.updateLockScreenMetadata(buildLockScreenMetadata(title, resolvedUrl));
      } catch {
        // Player may have been released before async artwork extraction finished
      }
    });
  }
}

export type SoundscapeId = 'mist' | 'silent';

export const SOUNDSCAPES: { id: SoundscapeId; label: string; description: string }[] = [
  { id: 'mist', label: 'Zen Music', description: 'Harmonic ambient drone' },
  { id: 'silent', label: 'Silence', description: 'Pure quiet' },
];

// Calibrated equal-dB comfort levels (~6.0 dB silky respiratory wave on -23.5 dBFS bed)
// Aligns closely with Meditation's 0.14 ambient bed so full phone/headphone volume stays soft and warm.
export const ZEN_AUDIO_LEVELS = {
  SOOTHING_BASELINE: 0.12,
  INHALE_MID: 0.12,       // Initial inhale tier before double-inhale top-off ("Inhale +")
  INHALE_PEAK: 0.16,      // Warm, non-fatiguing peak (~ -39.4 dBFS) even at high phone volume
  EXHALE_TROUGH: 0.08,    // Calm resting floor (~ -45.4 dBFS) — whisper-soft release
  HOLD_FULL: 0.16,        // Rock-solid steady sustain at full breath
  HOLD_EMPTY: 0.08,       // Rock-solid quiet stillness at empty lungs
} as const;

let soundPlayer: AudioPlayer | null = null;
let isMutedGlobal = false;
let isAudioConfigured = false;
let audioConfigPromise: Promise<void> | null = null;
let isSessionActive = false;
let isBreathPreRoll = false;
let isBreathPreRollDesired = false;
let isSlowDownActive = false;
let isBreathPaused = false;
let fadeInterval: ReturnType<typeof setInterval> | null = null;
let fadeGeneration = 0;
let currentTargetVolume: number = ZEN_AUDIO_LEVELS.INHALE_PEAK;
let currentAudioVolume: number = 0;
let currentBreathPhaseKind: 'inhale' | 'exhale' | 'hold' = 'inhale';
let currentPhaseTotalSeconds = 4;
let suppressAutoPauseUntilMs = 0;
let suppressAutoResumeUntilMs = 0;

let breathOwnerToken = 0;
let meditationOwnerToken = 0;

function disposePlayer(player: AudioPlayer | null) {
  if (!player) return;
  try {
    player.pause();
  } catch {
    // ignore
  }
  try {
    (player as AudioPlayer & { remove?: () => void }).remove?.();
  } catch {
    // ignore
  }
  try {
    (player as AudioPlayer & { release?: () => void }).release?.();
  } catch {
    // ignore
  }
}

export type PlaybackStateListener = (isPlaying: boolean) => void;
let meditationPlaybackListener: PlaybackStateListener | null = null;
let breathPlaybackListener: PlaybackStateListener | null = null;
let meditationTickListener: (() => void) | null = null;

export function setMeditationPlaybackListener(listener: PlaybackStateListener | null) {
  meditationPlaybackListener = listener;
}

export function setMeditationTickListener(listener: (() => void) | null) {
  meditationTickListener = listener;
}

export function setBreathPlaybackListener(listener: PlaybackStateListener | null) {
  breathPlaybackListener = listener;
}

function clearFade() {
  fadeGeneration += 1;
  if (fadeInterval) {
    clearInterval(fadeInterval);
    fadeInterval = null;
  }
}

type RampMode = 'slow-in' | 'slow-out' | 'inhale' | 'exhale' | 'smooth';

/**
 * Maps normalized progress [0, 1] onto a gentle symmetric equal-dB cosine S-curve so
 * breath swells and releases move at a smooth, unhurried pace with zero slope spikes into Hold.
 * When starting from digital silence (`fromSafe < 0.002`), sweeps smoothly across 65% of the phase
 * (up to 2600ms) with a soft sine-power mist gate so Inhale #1 feels as smooth as middle inhales.
 */
function computePerceptualVolume(
  fromSafe: number,
  toSafe: number,
  progress: number,
  mode: RampMode,
  elapsedMs: number,
  remainingDurationMs: number,
  entryFloorOverride?: number
): number {
  // Symmetric half-cosine S-curve for inhale/exhale/smooth avoids the fast early jump of steep
  // visual beziers, giving a slow, velvety audio glide across all phase durations (1.5s to 8s).
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * progress);

  if (fromSafe < 0.002 && toSafe >= 0.002) {
    const gateMs = Math.min(2600, Math.max(550, remainingDurationMs * 0.65));
    const gp = Math.min(1, elapsedMs / Math.max(1, gateMs));
    const entryGate =
      elapsedMs >= gateMs ? 1 : Math.pow(Math.sin(0.5 * Math.PI * gp), 2.2);
    const entryFloor = Math.max(
      0.005,
      entryFloorOverride ?? Math.min(toSafe, ZEN_AUDIO_LEVELS.EXHALE_TROUGH)
    );
    const body =
      toSafe > entryFloor
        ? entryFloor * Math.pow(toSafe / entryFloor, eased)
        : toSafe;
    return body * entryGate;
  }

  if (toSafe < 0.002 && fromSafe >= 0.002) {
    if (mode === 'exhale') {
      // Smooth final-breath release down to whisper floor, then soft quiet tail to zero
      const releaseEnd = 0.025;
      if (progress < 0.82 && fromSafe > releaseEnd) {
        const subP = progress / 0.82;
        const subEased = 0.5 - 0.5 * Math.cos(Math.PI * subP);
        return fromSafe * Math.pow(releaseEnd / fromSafe, subEased);
      }
      const tailP = fromSafe > releaseEnd ? (progress - 0.82) / 0.18 : progress;
      const startTail = Math.min(fromSafe, releaseEnd);
      const fadeOut = 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, tailP));
      return startTail * Math.pow(fadeOut, 1.5);
    }
    const fadeOut = 0.5 + 0.5 * Math.cos(Math.PI * progress);
    return fromSafe * Math.pow(fadeOut, 1.6);
  }

  if (fromSafe >= 0.002 && toSafe >= 0.002) {
    return fromSafe * Math.pow(toSafe / fromSafe, eased);
  }

  return fromSafe + (toSafe - fromSafe) * eased;
}

/**
 * Smoothly ramps player volume using circle-matched perceptual curves and wall-clock timing.
 * Optionally waits until ExoPlayer starts outputting frames at 0.000 before climbing.
 */
function rampVolume(
  player: AudioPlayer,
  fromVolume: number,
  toVolume: number,
  durationMs: number,
  modeOrOnComplete?: RampMode | (() => void),
  onComplete?: () => void,
  waitForPlayback: boolean = false,
  entryFloorOverride?: number
) {
  clearFade();
  let mode: RampMode = 'smooth';
  let callback = onComplete;
  if (typeof modeOrOnComplete === 'function') {
    callback = modeOrOnComplete;
  } else if (typeof modeOrOnComplete === 'string') {
    mode = modeOrOnComplete;
  }

  const clampedFrom = Math.max(0, Math.min(1, fromVolume));
  const clampedTo = Math.max(0, Math.min(1, toVolume));

  if (durationMs <= 0 || Math.abs(clampedFrom - clampedTo) < 0.002) {
    player.volume = clampedTo;
    currentAudioVolume = clampedTo;
    callback?.();
    return;
  }

  const intervalTime = 20;
  const generation = fadeGeneration;
  let intervalHandle: ReturnType<typeof setInterval> | null = null;

  let hasPlaybackStarted = !waitForPlayback;
  let settleHoldDone = !waitForPlayback;
  let waitTicks = 0;
  const maxWaitTicks = 35; // Up to ~700ms buffer wait for cold ExoPlayer/AudioTrack startup
  let rampStartMs = Date.now();
  let remainingDurationMs = durationMs;
  let lastWrittenVolume = clampedFrom;

  player.volume = clampedFrom;
  currentAudioVolume = clampedFrom;

  intervalHandle = setInterval(() => {
    if (generation !== fadeGeneration) {
      return;
    }
    if (player !== soundPlayer && player !== meditationPlayer) {
      if (fadeInterval === intervalHandle) {
        clearFade();
      }
      return;
    }

    if (!hasPlaybackStarted) {
      if (player.playing || waitTicks >= maxWaitTicks) {
        hasPlaybackStarted = true;
        // Let ExoPlayer AudioTrack emit at least 1 frame at strict 0.000 before climbing
        return;
      }
      waitTicks += 1;
      try {
        player.volume = clampedFrom;
        currentAudioVolume = clampedFrom;
      } catch {
        clearFade();
      }
      return;
    }

    if (!settleHoldDone) {
      settleHoldDone = true;
      rampStartMs = Date.now();
      const waitedMs = (waitTicks + 1) * intervalTime;
      // Preserve a calm, unhurried swell without compressing the first ramp after a cold wait
      const minComfortDurationMs = Math.max(Math.min(durationMs, 400), Math.round(durationMs * 0.7));
      remainingDurationMs = Math.max(minComfortDurationMs, durationMs - waitedMs);
    }

    const elapsedMs = Date.now() - rampStartMs;
    const progress = Math.min(1, elapsedMs / Math.max(1, remainingDurationMs));
    const current = Math.max(
      0,
      Math.min(
        1,
        computePerceptualVolume(
          clampedFrom,
          clampedTo,
          progress,
          mode,
          elapsedMs,
          remainingDurationMs,
          entryFloorOverride
        )
      )
    );

    try {
      currentAudioVolume = current;
      if (progress >= 1 || Math.abs(current - lastWrittenVolume) >= 0.0004) {
        player.volume = current;
        lastWrittenVolume = current;
      }

      if (progress >= 1) {
        clearFade();
        player.volume = clampedTo;
        currentAudioVolume = clampedTo;
        callback?.();
      }
    } catch {
      clearFade();
    }
  }, intervalTime);
  fadeInterval = intervalHandle;
}

export function isAudioModeConfigured(): boolean {
  return isAudioConfigured;
}

export async function configureAudioMode(): Promise<void> {
  void ensureLockScreenArtworkUrl();
  if (isAudioConfigured) return;
  if (audioConfigPromise) return audioConfigPromise;

  audioConfigPromise = setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  })
    .then(() => {
      isAudioConfigured = true;
    })
    .catch(() => {
      // Allow retry on next call if audio mode setup failed transiently
    })
    .finally(() => {
      audioConfigPromise = null;
    });

  return audioConfigPromise;
}

/**
 * Pre-warms the breathing audio engine during the 3-second preparation countdown.
 * Pre-loads the asset and silently pre-rolls ExoPlayer at strict 0.000 volume when unmuted
 * so the first inhale swells instantaneously without a cold-start audio glitch or rushed ramp.
 */
export function prepareZenBreathscape(options?: { isMuted?: boolean }): number {
  breathOwnerToken += 1;
  const prepOwner = breathOwnerToken;
  try {
    isSessionActive = false;
    isBreathPreRoll = false;
    isBreathPreRollDesired = !options?.isMuted;
    isSlowDownActive = false;
    isBreathPaused = false;
    suppressAutoPauseUntilMs = 0;
    suppressAutoResumeUntilMs = 0;
    currentAudioVolume = 0;
    currentTargetVolume = ZEN_AUDIO_LEVELS.INHALE_PEAK;
    currentBreathPhaseKind = 'inhale';
    currentPhaseTotalSeconds = 4;
    clearFade();

    const hadExistingPlayer = !!soundPlayer;
    if (!soundPlayer) {
      soundPlayer = createAudioPlayer(BREATH_AMBIENT_ASSET, {
        keepAudioSessionActive: true,
      });
      soundPlayer.loop = true;
    }
    soundPlayer.volume = 0;
    soundPlayer.pause();
    if (hadExistingPlayer) {
      try {
        if (soundPlayer.currentTime > 0.05) {
          void soundPlayer.seekTo(0).catch(() => {});
        }
      } catch {
        // Ignore seek errors before player finishes loading
      }
    }
    setupStatusListener(soundPlayer);

    const beginSilentBreathPreRoll = () => {
      if (
        prepOwner !== breathOwnerToken ||
        isSessionActive ||
        isBreathPaused ||
        !isBreathPreRollDesired ||
        !soundPlayer
      ) {
        return;
      }
      try {
        isBreathPreRoll = true;
        soundPlayer.loop = true;
        soundPlayer.volume = 0;
        currentAudioVolume = 0;
        suppressAutoPauseUntilMs = Date.now() + 900;
        soundPlayer.play();
      } catch {
        isBreathPreRoll = false;
      }
    };

    if (isAudioConfigured) {
      beginSilentBreathPreRoll();
    } else {
      void configureAudioMode().then(beginSilentBreathPreRoll);
    }
  } catch {
    // Graceful fallback
  }
  return breathOwnerToken;
}

/**
 * Keeps breathing silent pre-roll aligned with pause/mute actions during the 3-second countdown.
 */
export function setZenBreathscapePreRollPaused(paused: boolean) {
  if (isSessionActive) return;
  const wasDesired = isBreathPreRollDesired;
  isBreathPreRollDesired = !paused;
  try {
    if (!soundPlayer) return;
    if (paused) {
      if (!wasDesired && !isBreathPreRoll && !soundPlayer.playing) {
        soundPlayer.volume = 0;
        currentAudioVolume = 0;
        return;
      }
      isBreathPreRoll = false;
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
      soundPlayer.pause();
      return;
    }
    if (wasDesired || (isBreathPreRoll && soundPlayer.playing)) {
      return;
    }
    const prepOwner = breathOwnerToken;
    const resumePreRoll = () => {
      if (
        prepOwner !== breathOwnerToken ||
        isSessionActive ||
        !isBreathPreRollDesired ||
        !soundPlayer
      ) {
        return;
      }
      isBreathPreRoll = true;
      soundPlayer.loop = true;
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
      suppressAutoPauseUntilMs = Date.now() + 900;
      soundPlayer.play();
    };
    if (isAudioConfigured) {
      resumePreRoll();
    } else {
      void configureAudioMode().then(resumePreRoll);
    }
  } catch {
    // Graceful fallback
  }
}

let statusSubscription: { remove: () => void } | null = null;
let breathWatchdog: ReturnType<typeof setInterval> | null = null;

function stopBreathWatchdog() {
  if (breathWatchdog) {
    clearInterval(breathWatchdog);
    breathWatchdog = null;
  }
}

function ensureBreathPlayingFromWatchdog() {
  if (!soundPlayer || !isSessionActive || isSlowDownActive || isBreathPaused || isMutedGlobal) {
    return;
  }
  try {
    soundPlayer.loop = true;
    if (!soundPlayer.playing) {
      // Watchdog only rescues missed track-end loops, never overriding mid-track OS focus pauses
      const atTrackEnd =
        soundPlayer.duration > 1 &&
        soundPlayer.currentTime >= soundPlayer.duration - 0.8;
      if (!atTrackEnd) return;
      suppressAutoPauseUntilMs = Date.now() + 900;
      void soundPlayer.seekTo(0);
      soundPlayer.volume = currentAudioVolume > 0.002 ? currentAudioVolume : currentTargetVolume;
      soundPlayer.play();
    }
  } catch {
    // Graceful fallback
  }
}

function startBreathWatchdog() {
  stopBreathWatchdog();
  breathWatchdog = setInterval(() => {
    ensureBreathPlayingFromWatchdog();
  }, 5000);
}

function syncBreathLockScreenControls(active: boolean) {
  if (!soundPlayer || !canUseLockScreenControls()) return;
  try {
    if (active && !isMutedGlobal) {
      const targetPlayer = soundPlayer;
      activatePlayerForLockScreen(
        targetPlayer,
        'Breathing Practice',
        () =>
          soundPlayer === targetPlayer &&
          isSessionActive &&
          !isSlowDownActive &&
          !isMutedGlobal
      );
    } else {
      soundPlayer.setActiveForLockScreen(false);
    }
  } catch {
    // Graceful fallback
  }
}

function setupStatusListener(player: AudioPlayer) {
  if (statusSubscription) return;
  try {
    statusSubscription = player.addListener('playbackStatusUpdate', (status) => {
      if (!isSessionActive || isSlowDownActive || player !== soundPlayer) return;

      // Seamless loop safety net: only resume if stopped and not looping natively
      if (status.didJustFinish && !status.playing && !isBreathPaused && !isMutedGlobal) {
        try {
          suppressAutoPauseUntilMs = Date.now() + 900;
          player.loop = true;
          void player.seekTo(0);
          player.volume = currentAudioVolume;
          player.play();
        } catch {
          // ignore
        }
        return;
      }

      // Bidirectional remote media controls for breathing session (lockscreen / bluetooth headsets)
      // Guard against startup transitions, unloaded metadata, loop boundaries, and our own de-click fades
      const now = Date.now();
      if (
        breathPlaybackListener &&
        !isMutedGlobal &&
        status.isLoaded &&
        !status.didJustFinish &&
        !status.isBuffering
      ) {
        const isNearLoopBoundary =
          status.duration > 1 && status.currentTime >= status.duration - 0.35;

        if (
          !status.playing &&
          !isBreathPaused &&
          !isNearLoopBoundary &&
          now >= suppressAutoPauseUntilMs
        ) {
          isBreathPaused = true;
          breathPlaybackListener(false);
        } else if (
          status.playing &&
          isBreathPaused &&
          now >= suppressAutoResumeUntilMs
        ) {
          isBreathPaused = false;
          breathPlaybackListener(true);
        }
      }
    });
  } catch {
    // Graceful fallback if addListener is unavailable
  }
}

/**
 * Starts the relaxing background sound cleanly from 0.000 right as the first inhale opens,
 * locked to the expanding circle's bezier motion and synced with ExoPlayer startup.
 */
export function startZenBreathscape(options?: {
  isMuted?: boolean;
  firstPhaseSeconds?: number;
  isPartialInhale?: boolean;
}) {
  try {
    const reusePreRollPlayer = !!(
      soundPlayer &&
      isBreathPreRoll &&
      soundPlayer.playing &&
      (soundPlayer.isLoaded ?? true)
    );
    isSessionActive = true;
    isBreathPreRoll = false;
    isBreathPreRollDesired = false;
    isBreathPaused = false;
    isMutedGlobal = !!options?.isMuted;
    isSlowDownActive = false;

    const firstTarget = options?.isPartialInhale
      ? ZEN_AUDIO_LEVELS.INHALE_MID
      : ZEN_AUDIO_LEVELS.INHALE_PEAK;
    currentTargetVolume = firstTarget;
    currentBreathPhaseKind = 'inhale';
    currentPhaseTotalSeconds = options?.firstPhaseSeconds ?? 4;

    if (!soundPlayer) {
      soundPlayer = createAudioPlayer(BREATH_AMBIENT_ASSET, {
        keepAudioSessionActive: true,
      });
      soundPlayer.loop = true;
    }
    setupStatusListener(soundPlayer);
    clearFade();

    soundPlayer.volume = 0;
    currentAudioVolume = 0;

    if (isMutedGlobal) {
      suppressAutoResumeUntilMs = Date.now() + 450;
      soundPlayer.pause();
      syncBreathLockScreenControls(false);
      return;
    }

    const sessionGen = fadeGeneration;
    const introDurationMs = Math.max(
      1000,
      (options?.firstPhaseSeconds ?? 4) * 1000
    );

    const beginPlayback = () => {
      if (
        !isSessionActive ||
        isBreathPaused ||
        isMutedGlobal ||
        isSlowDownActive ||
        !soundPlayer ||
        fadeGeneration !== sessionGen
      ) {
        return;
      }

      suppressAutoPauseUntilMs = Date.now() + 900;
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
      const alreadyStreaming = !!(
        reusePreRollPlayer &&
        soundPlayer.playing &&
        (soundPlayer.isLoaded ?? true)
      );
      if (!alreadyStreaming) {
        soundPlayer.play();
      }
      syncBreathLockScreenControls(true);
      startBreathWatchdog();

      rampVolume(
        soundPlayer,
        0,
        firstTarget,
        introDurationMs,
        'inhale',
        undefined,
        !alreadyStreaming
      );
    };

    if (isAudioConfigured) {
      beginPlayback();
    } else {
      void configureAudioMode().then(beginPlayback);
    }
  } catch {
    // Graceful fallback
  }
}

export type BreathModulationOptions = {
  phaseLabel: string;
  durationSeconds: number;
  isHoldAfterExhale?: boolean;
  isFinalPhase?: boolean;
  isPartialInhale?: boolean;
};

/**
 * Dynamically modulates ambient volume to match breathing flow across all techniques:
 * - Inhale: gentle equal-dB cosine S-curve glide up to 0.20 peak (0.15 mid on "Inhale +")
 * - Hold: rock-solid steady sustained plateau on the RMS-leveled bed
 * - Exhale: smooth equal-dB cosine release down to 0.09 soft resting floor
 * - Final Exhale: progressively eases down to silence
 */
export function modulateZenBreathscapePhase({
  phaseLabel,
  durationSeconds,
  isHoldAfterExhale = false,
  isFinalPhase = false,
  isPartialInhale = false,
}: BreathModulationOptions) {
  if (!isSessionActive || isSlowDownActive || !soundPlayer) {
    return;
  }

  const durationMs = Math.max(500, durationSeconds * 1000);
  const normalized = phaseLabel.toLowerCase();
  currentPhaseTotalSeconds = Math.max(0.5, durationSeconds);

  if (isFinalPhase) {
    currentBreathPhaseKind = 'exhale';
    currentTargetVolume = 0;
    if (!isMutedGlobal && !isBreathPaused) {
      slowDownZenBreathscape(durationMs);
    }
    return;
  }

  let nextTarget = currentTargetVolume;
  let rampMode: RampMode = 'smooth';
  let rampDurationMs = durationMs;

  if (normalized.includes('hold')) {
    currentBreathPhaseKind = 'hold';
    nextTarget = isHoldAfterExhale
      ? ZEN_AUDIO_LEVELS.HOLD_EMPTY
      : ZEN_AUDIO_LEVELS.HOLD_FULL;
    rampMode = 'smooth';
    rampDurationMs = 320;
  } else if (normalized.includes('inhale')) {
    currentBreathPhaseKind = 'inhale';
    nextTarget = isPartialInhale
      ? ZEN_AUDIO_LEVELS.INHALE_MID
      : ZEN_AUDIO_LEVELS.INHALE_PEAK;
    rampMode = 'inhale';
  } else if (normalized.includes('exhale')) {
    currentBreathPhaseKind = 'exhale';
    nextTarget = ZEN_AUDIO_LEVELS.EXHALE_TROUGH;
    rampMode = 'exhale';
  } else {
    return;
  }

  currentTargetVolume = nextTarget;

  // Still track target/phase while muted/paused so unmuting or resuming matches the live phase
  if (isMutedGlobal || isBreathPaused) {
    return;
  }

  const needsStartupWait = !soundPlayer.playing;
  if (needsStartupWait) {
    try {
      suppressAutoPauseUntilMs = Date.now() + 900;
      soundPlayer.loop = true;
      soundPlayer.volume = currentAudioVolume;
      soundPlayer.play();
    } catch {
      // ignore
    }
  }

  rampVolume(
    soundPlayer,
    currentAudioVolume,
    nextTarget,
    rampDurationMs,
    rampMode,
    undefined,
    needsStartupWait && currentAudioVolume < 0.002
  );
}

/**
 * De-clicks and pauses background sound smoothly.
 */
export function pauseZenBreathscape() {
  isBreathPaused = true;
  suppressAutoResumeUntilMs = Date.now() + 450;
  clearFade();
  stopBreathWatchdog();
  try {
    if (soundPlayer && isSessionActive) {
      if (!soundPlayer.playing || currentAudioVolume < 0.005) {
        soundPlayer.volume = 0;
        currentAudioVolume = 0;
        soundPlayer.pause();
        return;
      }
      rampVolume(soundPlayer, currentAudioVolume, 0, 240, 'slow-out', () => {
        if (!isBreathPaused && isSessionActive) return;
        try {
          soundPlayer?.pause();
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // Graceful fallback
  }
}

/**
 * Resumes background sound softly along the remaining fraction of the active breath phase.
 */
export function resumeZenBreathscape(options?: { remainingSeconds?: number }) {
  isBreathPaused = false;
  clearFade();
  try {
    if (soundPlayer && isSessionActive && !isMutedGlobal) {
      if (isSlowDownActive || currentTargetVolume < 0.002) {
        soundPlayer.pause();
        return;
      }

      const startVol = soundPlayer.playing ? currentAudioVolume : 0;
      suppressAutoPauseUntilMs = Date.now() + 900;
      soundPlayer.loop = true;
      soundPlayer.volume = startVol;
      currentAudioVolume = startVol;
      soundPlayer.play();
      syncBreathLockScreenControls(true);
      startBreathWatchdog();

      const remainingSec = options?.remainingSeconds ?? currentPhaseTotalSeconds;
      const remainingMs = Math.max(400, remainingSec * 1000);

      let resumeMode: RampMode = 'smooth';
      let resumeDurationMs = 420;
      let resumeEntryFloor: number | undefined;

      if (currentBreathPhaseKind === 'inhale') {
        resumeMode = 'inhale';
        resumeDurationMs = remainingMs;
      } else if (currentBreathPhaseKind === 'exhale') {
        resumeMode = 'exhale';
        resumeDurationMs = remainingMs;
        const fracLeft = Math.max(
          0.15,
          Math.min(1, remainingSec / Math.max(0.5, currentPhaseTotalSeconds))
        );
        resumeEntryFloor =
          ZEN_AUDIO_LEVELS.EXHALE_TROUGH *
          Math.pow(ZEN_AUDIO_LEVELS.INHALE_PEAK / ZEN_AUDIO_LEVELS.EXHALE_TROUGH, fracLeft);
      }

      rampVolume(
        soundPlayer,
        startVol,
        currentTargetVolume,
        resumeDurationMs,
        resumeMode,
        undefined,
        startVol < 0.002,
        resumeEntryFloor
      );
    }
  } catch {
    // Graceful fallback
  }
}

/**
 * Toggles or updates mute state with smooth volume transitions while respecting pause state.
 */
export function setZenBreathscapeMuted(isMuted: boolean) {
  isMutedGlobal = isMuted;
  try {
    if (soundPlayer && isSessionActive) {
      if (isMuted) {
        stopBreathWatchdog();
        suppressAutoResumeUntilMs = Date.now() + 450;
        syncBreathLockScreenControls(false);
        if (!soundPlayer.playing && currentAudioVolume < 0.005) {
          clearFade();
          soundPlayer.volume = 0;
          currentAudioVolume = 0;
          soundPlayer.pause();
          return;
        }
        rampVolume(soundPlayer, currentAudioVolume, 0, 250, 'slow-out', () => {
          if (!isMutedGlobal && !isBreathPaused) return;
          try {
            if (soundPlayer) {
              soundPlayer.volume = 0;
              soundPlayer.pause();
            }
          } catch {
            // ignore
          }
        });
      } else {
        if (isBreathPaused || isSlowDownActive || currentTargetVolume < 0.002) {
          return;
        }
        const startVol = soundPlayer.playing ? currentAudioVolume : 0;
        suppressAutoPauseUntilMs = Date.now() + 900;
        soundPlayer.loop = true;
        soundPlayer.volume = startVol;
        currentAudioVolume = startVol;
        soundPlayer.play();
        syncBreathLockScreenControls(true);
        startBreathWatchdog();
        const unmuteMode: RampMode =
          currentBreathPhaseKind === 'inhale' ? 'inhale' : 'smooth';
        rampVolume(
          soundPlayer,
          startVol,
          currentTargetVolume,
          1100,
          unmuteMode,
          undefined,
          startVol < 0.002
        );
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
  durationMs: number = 3000,
  onComplete?: () => void
) {
  isSlowDownActive = true;
  stopBreathWatchdog();
  try {
    if (soundPlayer && isSessionActive && !isMutedGlobal && !isBreathPaused) {
      const dissolveDuration = Math.max(800, durationMs);
      rampVolume(
        soundPlayer,
        currentAudioVolume,
        0,
        dissolveDuration,
        'exhale',
        () => {
          try {
            if (soundPlayer) {
              soundPlayer.volume = 0;
              currentAudioVolume = 0;
              soundPlayer.pause();
            }
          } catch {
            // ignore
          }
          syncBreathLockScreenControls(false);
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
export function stopZenBreathscapeImmediately(ownerToken?: number) {
  if (ownerToken !== undefined && ownerToken !== breathOwnerToken) {
    return;
  }
  clearFade();
  stopBreathWatchdog();
  isSessionActive = false;
  isBreathPreRoll = false;
  isBreathPreRollDesired = false;
  isSlowDownActive = false;
  isBreathPaused = false;
  suppressAutoPauseUntilMs = 0;
  suppressAutoResumeUntilMs = 0;
  try {
    if (soundPlayer) {
      syncBreathLockScreenControls(false);
      soundPlayer.volume = 0;
      currentAudioVolume = 0;
      soundPlayer.pause();
    }
  } catch {
    // Graceful fallback
  }
}


/**
 * Releases native audio player to free memory when leaving the session screen.
 */
export function releaseZenBreathscape(ownerToken?: number) {
  if (ownerToken !== undefined && ownerToken !== breathOwnerToken) {
    return;
  }
  clearFade();
  stopBreathWatchdog();
  isSessionActive = false;
  isBreathPreRoll = false;
  isBreathPreRollDesired = false;
  isSlowDownActive = false;
  isBreathPaused = false;
  suppressAutoPauseUntilMs = 0;
  suppressAutoResumeUntilMs = 0;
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
      if (canUseLockScreenControls()) {
        soundPlayer.setActiveForLockScreen(false);
      }
      soundPlayer.volume = 0;
    } catch {
      // ignore
    }
    currentAudioVolume = 0;
    disposePlayer(soundPlayer);
    soundPlayer = null;
  }
}

let bellPlayer: AudioPlayer | null = null;
let bellPlaybackGeneration = 0;

/**
 * Pre-warms the singing bowl player during the 3-second countdown so the opening
 * bell triggers with zero loading latency right on the exact beat at 0:00.
 */
export function prepareSingingBowl() {
  try {
    bellPlaybackGeneration += 1;
    void configureAudioMode();
    if (!bellPlayer) {
      bellPlayer = createAudioPlayer(SINGING_BOWL_ASSET, {
        keepAudioSessionActive: true,
      });
      bellPlayer.loop = false;
    }
    bellPlayer.volume = 0;
    bellPlayer.pause();
    try {
      if (bellPlayer.currentTime > 0.05) {
        void bellPlayer.seekTo(0).catch(() => {});
      }
    } catch {
      // Ignore seek errors before player finishes loading
    }
  } catch {
    // Graceful fallback
  }
}

/**
 * Plays the warm felt-mallet Tibetan Singing Bowl bell.
 * Used for session start and closing so meditators with closed eyes
 * hear a gentle, non-startling cue at the exact right moment.
 */
export function playSingingBowl(volume = 0.50) {
  const myGen = ++bellPlaybackGeneration;
  const clampedVol = Math.max(0, Math.min(1, volume));

  const triggerPlayback = async () => {
    try {
      if (!isAudioConfigured) {
        await configureAudioMode();
      }
      if (myGen !== bellPlaybackGeneration) return;

      if (!bellPlayer) {
        bellPlayer = createAudioPlayer(SINGING_BOWL_ASSET, {
          keepAudioSessionActive: true,
        });
        bellPlayer.loop = false;
      } else {
        bellPlayer.pause();
      }

      // Reset ended/mid-track position before checking isLoaded (ExoPlayer STATE_ENDED reports isLoaded=false)
      if (bellPlayer.currentTime > 0.05) {
        await bellPlayer.seekTo(0);
      }
      if (myGen !== bellPlaybackGeneration || !bellPlayer) return;

      // Wait briefly if native player is still buffering on cold start so attack chime isn't clipped
      for (let wait = 0; wait < 20; wait += 1) {
        if (myGen !== bellPlaybackGeneration || !bellPlayer) return;
        if (bellPlayer.isLoaded) break;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      if (myGen !== bellPlaybackGeneration || !bellPlayer) return;

      bellPlayer.volume = clampedVol;
      bellPlayer.play();
    } catch {
      // Graceful fallback
    }
  };

  void triggerPlayback();
}

export function playOpeningBell() {
  playSingingBowl(0.26);
}

export function playClosingGong() {
  playSingingBowl(0.30);
}

export function stopSingingBowl() {
  bellPlaybackGeneration += 1;
  try {
    if (bellPlayer) {
      bellPlayer.volume = 0;
      bellPlayer.pause();
    }
  } catch {
    // ignore
  }
}

// Clean no-ops for breath wave
export function playBreathWave(_phase?: 'inhale' | 'hold' | 'exhale') {}
export function playZenChime(_type?: string) {}
export const releaseZenChimes = releaseZenBreathscape;

// ── Meditation Ambient Soundscape Manager (Isolated State & Loop Watchdog) ──
export const MEDITATION_AUDIO_LEVELS = {
  BASELINE: 0.13, // Quiet ambient cushion in stillness gaps (~ -40.3 dBFS, soft at full volume)
  DUCKED: 0.08,   // Whisper-soft vocal bed (~ -44.5 dBFS, ~14.4 dB below 0.42 voice)
} as const;

let meditationPlayer: AudioPlayer | null = null;
let meditationStatusSub: { remove: () => void } | null = null;
let meditationWatchdog: ReturnType<typeof setInterval> | null = null;
let meditationFadeInterval: ReturnType<typeof setInterval> | null = null;
let meditationBreathInterval: ReturnType<typeof setInterval> | null = null;
let meditationFadeGen = 0;
let meditationStartGen = 0;
let meditationCurrentVolume = 0;
let isMeditationSessionActive = false;
let isMeditationPreRoll = false;
let isMeditationPaused = false;
let isMeditationClosingFade = false;
let isMeditationMutedTransition = false;
let meditationBaselineVolume: number = MEDITATION_AUDIO_LEVELS.BASELINE;
let isMeditationDucked = false;
let isMeditationBreathWaveDesired = false;
let suppressMedAutoPauseUntilMs = 0;
let suppressMedAutoResumeUntilMs = 0;

function stopMeditationAmbientBreath() {
  if (meditationBreathInterval) {
    clearInterval(meditationBreathInterval);
    meditationBreathInterval = null;
  }
}

function startMeditationAmbientBreath(centerVolume: number) {
  stopMeditationAmbientBreath();
  if (
    !meditationPlayer ||
    !isMeditationSessionActive ||
    isMeditationPaused ||
    isMeditationClosingFade ||
    isMeditationDucked ||
    centerVolume <= 0.05
  ) {
    return;
  }

  const startedAtMs = Date.now();
  const periodMs = 20_000;
  const swing = Math.min(0.025, centerVolume * 0.18);
  let lastWritten = meditationCurrentVolume;

  meditationBreathInterval = setInterval(() => {
    if (
      !meditationPlayer ||
      !isMeditationSessionActive ||
      isMeditationPaused ||
      isMeditationClosingFade ||
      isMeditationDucked ||
      meditationFadeInterval !== null
    ) {
      stopMeditationAmbientBreath();
      return;
    }
    if (!meditationPlayer.playing) return;

    const phase = ((Date.now() - startedAtMs) / periodMs) * 2 * Math.PI;
    const nextVol = Math.max(0.05, Math.min(1, centerVolume + swing * Math.sin(phase)));
    meditationCurrentVolume = nextVol;
    if (Math.abs(nextVol - lastWritten) >= 0.0005) {
      try {
        meditationPlayer.volume = nextVol;
        lastWritten = nextVol;
      } catch {
        stopMeditationAmbientBreath();
      }
    }
  }, 120);
}

function clearMeditationFade() {
  stopMeditationAmbientBreath();
  meditationFadeGen += 1;
  if (meditationFadeInterval) {
    clearInterval(meditationFadeInterval);
    meditationFadeInterval = null;
  }
}

function stopMeditationWatchdog() {
  if (meditationWatchdog) {
    clearInterval(meditationWatchdog);
    meditationWatchdog = null;
  }
}

function detachMeditationListener() {
  if (meditationStatusSub) {
    try {
      meditationStatusSub.remove();
    } catch {
      // ignore
    }
    meditationStatusSub = null;
  }
}

function getMeditationTargetVolume(): number {
  return isMeditationDucked
    ? Math.min(meditationBaselineVolume, MEDITATION_AUDIO_LEVELS.DUCKED)
    : meditationBaselineVolume;
}

function rampMeditationVolume(
  fromVolume: number,
  toVolume: number,
  durationMs: number,
  onComplete?: () => void,
  waitForPlayback: boolean = false,
) {
  clearMeditationFade();
  const player = meditationPlayer;
  if (!player) {
    onComplete?.();
    return;
  }

  const clampedFrom = Math.max(0, Math.min(1, fromVolume));
  const clampedTo = Math.max(0, Math.min(1, toVolume));

  if (durationMs <= 0 || Math.abs(clampedFrom - clampedTo) < 0.002) {
    player.volume = clampedTo;
    meditationCurrentVolume = clampedTo;
    onComplete?.();
    return;
  }

  const intervalTime = durationMs <= 300 ? 20 : 40;
  const gen = meditationFadeGen;
  let hasPlaybackStarted = !waitForPlayback;
  let settleHoldDone = !waitForPlayback;
  let waitTicks = 0;
  const maxWaitTicks = Math.max(8, Math.round(700 / intervalTime));
  let rampStartMs = Date.now();
  let remainingDurationMs = durationMs;
  let lastWrittenVolume = clampedFrom;

  player.volume = clampedFrom;
  meditationCurrentVolume = clampedFrom;

  meditationFadeInterval = setInterval(() => {
    if (gen !== meditationFadeGen || player !== meditationPlayer) {
      return;
    }

    if (!hasPlaybackStarted) {
      if (player.playing || waitTicks >= maxWaitTicks) {
        hasPlaybackStarted = true;
        return;
      }
      waitTicks += 1;
      try {
        player.volume = clampedFrom;
        meditationCurrentVolume = clampedFrom;
      } catch {
        clearMeditationFade();
      }
      return;
    }

    if (!settleHoldDone) {
      settleHoldDone = true;
      rampStartMs = Date.now();
      const waitedMs = (waitTicks + 1) * intervalTime;
      const minComfortDurationMs = Math.max(Math.min(durationMs, 400), Math.round(durationMs * 0.7));
      remainingDurationMs = Math.max(minComfortDurationMs, durationMs - waitedMs);
    }

    const elapsedMs = Date.now() - rampStartMs;
    const progress = Math.min(1, elapsedMs / Math.max(1, remainingDurationMs));
    const current = Math.max(
      0,
      Math.min(
        1,
        computePerceptualVolume(
          clampedFrom,
          clampedTo,
          progress,
          'smooth',
          elapsedMs,
          remainingDurationMs,
          clampedFrom < 0.002 && clampedTo >= 0.002 ? Math.min(clampedTo, 0.03) : undefined
        )
      )
    );

    try {
      meditationCurrentVolume = current;
      if (progress >= 1 || Math.abs(current - lastWrittenVolume) >= 0.0004) {
        player.volume = current;
        lastWrittenVolume = current;
      }

      if (progress >= 1) {
        clearMeditationFade();
        player.volume = clampedTo;
        meditationCurrentVolume = clampedTo;
        onComplete?.();
      }
    } catch {
      clearMeditationFade();
    }
  }, intervalTime);
}

function ensureMeditationPlaying(fromWatchdog = false) {
  if (
    !meditationPlayer ||
    !isMeditationSessionActive ||
    isMeditationPaused ||
    isMeditationClosingFade ||
    isMeditationMutedTransition
  ) {
    return;
  }
  try {
    meditationPlayer.loop = true;
    if (!meditationPlayer.playing) {
      // Watchdog only rescues missed track-end loops, never overriding mid-track OS audio focus pauses (e.g. phone calls)
      if (fromWatchdog) {
        const atTrackEnd =
          meditationPlayer.duration > 1 &&
          meditationPlayer.currentTime >= meditationPlayer.duration - 0.8;
        if (!atTrackEnd) return;
      }
      suppressMedAutoPauseUntilMs = Date.now() + 900;
      if (fromWatchdog) {
        void meditationPlayer.seekTo(0);
      }
      meditationPlayer.volume = meditationFadeInterval
        ? meditationCurrentVolume
        : meditationCurrentVolume > 0.002
          ? meditationCurrentVolume
          : getMeditationTargetVolume();
      meditationPlayer.play();
    }
  } catch {
    // Graceful fallback
  }
}

export function isZenMeditationSoundscapeActive(): boolean {
  return isMeditationSessionActive;
}

function attachMeditationLoopSafety(player: AudioPlayer) {
  detachMeditationListener();
  try {
    meditationStatusSub = player.addListener('playbackStatusUpdate', (status) => {
      if (!isMeditationSessionActive || player !== meditationPlayer) {
        return;
      }

      // During closing dissolve, still drive wall-clock tick to completion while skipping loop rescue/auto-pause
      if (isMeditationClosingFade) {
        if (status.isLoaded && status.playing && !isMeditationPaused) {
          meditationTickListener?.();
        }
        return;
      }

      // If the track finished and for any reason did not loop natively, resume cleanly
      if (status.didJustFinish && !status.playing && !isMeditationPaused) {
        try {
          suppressMedAutoPauseUntilMs = Date.now() + 900;
          player.loop = true;
          void player.seekTo(0);
          player.volume = meditationCurrentVolume || getMeditationTargetVolume();
          player.play();
        } catch {
          // ignore
        }
        return;
      }

      // Bidirectional remote media controls (lockscreen notification & bluetooth headsets)
      // Guard against startup, unloaded state, loop boundaries, and our own de-click fades
      const now = Date.now();
      if (status.isLoaded && !status.didJustFinish && !status.isBuffering) {
        const isNearLoopBoundary =
          status.duration > 1 && status.currentTime >= status.duration - 0.35;

        if (
          !status.playing &&
          !isMeditationPaused &&
          !isNearLoopBoundary &&
          now >= suppressMedAutoPauseUntilMs
        ) {
          isMeditationPaused = true;
          meditationPlaybackListener?.(false);
        } else if (
          status.playing &&
          isMeditationPaused &&
          now >= suppressMedAutoResumeUntilMs
        ) {
          isMeditationPaused = false;
          meditationPlaybackListener?.(true);
        }
      }

      // Native playback-driven heartbeat keeps cues & closing bell on-time even when screen is off
      if (status.isLoaded && status.playing && !isMeditationPaused) {
        meditationTickListener?.();
      }
    });
  } catch {
    // Watchdog below covers platforms where listener is unavailable
  }

  stopMeditationWatchdog();
  meditationWatchdog = setInterval(() => {
    ensureMeditationPlaying(true);
  }, 5000);
}

function disposeMeditationPlayer() {
  if (!meditationPlayer) return;
  try {
    if (canUseLockScreenControls()) {
      meditationPlayer.setActiveForLockScreen(false);
    }
  } catch {
    // ignore
  }
  disposePlayer(meditationPlayer);
  meditationPlayer = null;
}

/**
 * Instantiates the looping meditation AudioPlayer, binds lockscreen controls / ForegroundService,
 * and starts muted or silent playback if not paused. Caller must guard async readiness first.
 */
function startConfiguredMeditationPlayer(sessionTitle?: string) {
  meditationPlayer = createAudioPlayer(MEDITATION_SOUND_ASSET, {
    keepAudioSessionActive: true,
    updateInterval: 500,
  });
  meditationPlayer.loop = true;
  meditationPlayer.volume = 0;
  meditationCurrentVolume = 0;
  try {
    void meditationPlayer.seekTo(0);
  } catch {
    // ignore initial seek error before load
  }
  attachMeditationLoopSafety(meditationPlayer);
  if (isMeditationPaused || isMeditationClosingFade) {
    return;
  }

  suppressMedAutoPauseUntilMs = Date.now() + 900;
  meditationPlayer.play();
  if (canUseLockScreenControls()) {
    try {
      const targetPlayer = meditationPlayer;
      const title = sessionTitle ?? 'Meditation';
      activatePlayerForLockScreen(
        targetPlayer,
        title,
        () =>
          meditationPlayer === targetPlayer &&
          isMeditationSessionActive &&
          !isMeditationClosingFade
      );
    } catch {
      // Graceful fallback if lock-screen controls are unavailable
    }
  }
}

export function prepareZenMeditationSoundscape(options?: {
  sessionTitle?: string;
  prewarmForeground?: boolean;
}): number {
  meditationOwnerToken += 1;
  meditationStartGen += 1;
  const prepOwner = meditationOwnerToken;
  const prepStartGen = meditationStartGen;
  try {
    prepareSingingBowl();
    isMeditationPaused = false;
    isMeditationClosingFade = false;
    isMeditationMutedTransition = false;
    isMeditationDucked = false;
    isMeditationBreathWaveDesired = false;
    meditationBaselineVolume = 0;
    suppressMedAutoPauseUntilMs = 0;
    suppressMedAutoResumeUntilMs = 0;
    meditationCurrentVolume = 0;
    clearMeditationFade();
    stopMeditationWatchdog();

    if (!options?.prewarmForeground) {
      isMeditationSessionActive = false;
      isMeditationPreRoll = false;
      void configureAudioMode();
      if (meditationPlayer) {
        meditationPlayer.volume = 0;
        meditationPlayer.pause();
      }
      return meditationOwnerToken;
    }

    // Silently start the media player + ForegroundService immediately when Begin is tapped
    // (guaranteed foreground), so locking the phone even within the 3s prep countdown keeps audio alive.
    isMeditationSessionActive = true;
    isMeditationPreRoll = true;
    detachMeditationListener();
    disposeMeditationPlayer();

    const beginSilentPreRoll = () => {
      if (
        !isMeditationSessionActive ||
        !isMeditationPreRoll ||
        prepOwner !== meditationOwnerToken ||
        prepStartGen !== meditationStartGen
      ) {
        return;
      }
      startConfiguredMeditationPlayer(options?.sessionTitle);
    };

    if (isAudioConfigured) {
      beginSilentPreRoll();
    } else {
      void configureAudioMode().then(beginSilentPreRoll);
    }
  } catch {
    // Graceful fallback
  }
  return meditationOwnerToken;
}

export function startZenMeditationSoundscape(options?: {
  soundscape?: SoundscapeId;
  targetVolume?: number;
  fadeInMs?: number;
  sessionTitle?: string;
  initiallyDucked?: boolean;
}) {
  try {
    const soundscape = options?.soundscape ?? 'mist';
    const isSilent = soundscape === 'silent';
    const startOwner = meditationOwnerToken;
    const reusePreRollPlayer =
      isMeditationSessionActive &&
      (isMeditationPreRoll || isMeditationMutedTransition) &&
      !!meditationPlayer;

    meditationStartGen += 1;
    isMeditationSessionActive = true;
    isMeditationPreRoll = false;
    isMeditationPaused = false;
    isMeditationClosingFade = false;
    isMeditationMutedTransition = false;
    isMeditationDucked = !!options?.initiallyDucked;
    isMeditationBreathWaveDesired = !isSilent && !options?.initiallyDucked;
    meditationBaselineVolume = isSilent
      ? 0
      : (options?.targetVolume ?? MEDITATION_AUDIO_LEVELS.BASELINE);
    clearMeditationFade();
    const startGen = meditationFadeGen;

    // Seamless transition from 3s silent pre-roll (or interrupted mute fade): keep existing player &
    // ForegroundService alive without seek-flushing an actively streaming continuous drone.
    if (reusePreRollPlayer && meditationPlayer) {
      meditationPlayer.loop = true;
      meditationPlayer.volume = meditationCurrentVolume;
      if (!meditationPlayer.playing) {
        try {
          void meditationPlayer.seekTo(0);
        } catch {
          // ignore seek errors
        }
      }
      if (!isMeditationPaused && !isMeditationClosingFade) {
        suppressMedAutoPauseUntilMs = Date.now() + 900;
        if (!meditationPlayer.playing) {
          meditationPlayer.play();
        }
        const target = isSilent ? 0 : getMeditationTargetVolume();
        if (!isSilent && target > 0.002) {
          const fadeDuration = options?.fadeInMs ?? 4500;
          rampMeditationVolume(
            meditationCurrentVolume,
            target,
            fadeDuration,
            () => {
              if (
                isMeditationBreathWaveDesired &&
                !isMeditationDucked &&
                !isMeditationPaused &&
                !isMeditationClosingFade
              ) {
                startMeditationAmbientBreath(target);
              }
            },
            !meditationPlayer.playing,
          );
        }
      }
      return;
    }

    detachMeditationListener();
    stopMeditationWatchdog();
    disposeMeditationPlayer();

    const beginMeditationPlayback = () => {
      if (
        !isMeditationSessionActive ||
        startOwner !== meditationOwnerToken ||
        startGen !== meditationFadeGen
      ) {
        return;
      }

      startConfiguredMeditationPlayer(options?.sessionTitle);
      if (isMeditationPaused || isMeditationClosingFade) {
        return;
      }

      const target = isSilent ? 0 : getMeditationTargetVolume();
      if (!isSilent && target > 0.002) {
        const fadeDuration = options?.fadeInMs ?? 4500;
        rampMeditationVolume(
          0,
          target,
          fadeDuration,
          () => {
            if (
              isMeditationBreathWaveDesired &&
              !isMeditationDucked &&
              !isMeditationPaused &&
              !isMeditationClosingFade
            ) {
              startMeditationAmbientBreath(target);
            }
          },
          true,
        );
      }
    };

    if (isAudioConfigured) {
      beginMeditationPlayback();
    } else {
      void configureAudioMode().then(beginMeditationPlayback);
    }
  } catch {
    // Graceful fallback
  }
}

export function duckZenMeditationSoundscape(
  duckedVolume = MEDITATION_AUDIO_LEVELS.DUCKED,
  durationMs = 1200,
) {
  if (isMeditationClosingFade || isMeditationMutedTransition) {
    return;
  }
  const wasDucked = isMeditationDucked;
  isMeditationDucked = true;
  isMeditationBreathWaveDesired = false;
  stopMeditationAmbientBreath();
  if (
    !meditationPlayer ||
    !isMeditationSessionActive ||
    isMeditationPaused ||
    meditationBaselineVolume === 0
  ) {
    return;
  }
  const target = Math.min(meditationBaselineVolume, duckedVolume);
  if (
    wasDucked &&
    (meditationFadeInterval !== null || Math.abs(meditationCurrentVolume - target) < 0.002)
  ) {
    return;
  }
  try {
    ensureMeditationPlaying();
    rampMeditationVolume(meditationCurrentVolume, target, durationMs);
  } catch {
    // ignore
  }
}

export function unduckZenMeditationSoundscape(
  normalVolume?: number,
  durationMs = 3200,
  enableBreathWave = false,
) {
  if (isMeditationClosingFade || isMeditationMutedTransition) {
    return;
  }
  const wasDucked = isMeditationDucked;
  isMeditationDucked = false;
  isMeditationBreathWaveDesired = enableBreathWave;
  if (
    !meditationPlayer ||
    !isMeditationSessionActive ||
    isMeditationPaused ||
    meditationBaselineVolume === 0
  ) {
    return;
  }
  const target = normalVolume ?? meditationBaselineVolume;
  if (
    !wasDucked &&
    (meditationFadeInterval !== null || Math.abs(meditationCurrentVolume - target) < 0.002)
  ) {
    if (enableBreathWave && meditationFadeInterval === null) {
      startMeditationAmbientBreath(target);
    }
    return;
  }
  try {
    ensureMeditationPlaying();
    rampMeditationVolume(meditationCurrentVolume, target, durationMs, () => {
      if (
        isMeditationBreathWaveDesired &&
        !isMeditationDucked &&
        !isMeditationPaused &&
        !isMeditationClosingFade
      ) {
        startMeditationAmbientBreath(target);
      }
    });
  } catch {
    // ignore
  }
}

export function pauseZenMeditationSoundscape() {
  if (!meditationPlayer || !isMeditationSessionActive) return;
  isMeditationPaused = true;
  isMeditationMutedTransition = false;
  suppressMedAutoResumeUntilMs = Date.now() + 450;
  clearMeditationFade();
  try {
    if (!meditationPlayer.playing || meditationCurrentVolume < 0.005) {
      meditationPlayer.volume = 0;
      meditationCurrentVolume = 0;
      meditationPlayer.pause();
      return;
    }
    rampMeditationVolume(meditationCurrentVolume, 0, 240, () => {
      if (!isMeditationPaused && isMeditationSessionActive) return;
      try {
        meditationPlayer?.pause();
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

export function resumeZenMeditationSoundscape(targetVolume?: number) {
  if (!meditationPlayer || !isMeditationSessionActive) return;
  isMeditationPaused = false;
  isMeditationMutedTransition = false;
  if (isMeditationClosingFade) {
    meditationPlayer.pause();
    return;
  }
  clearMeditationFade();
  try {
    if (targetVolume !== undefined) {
      meditationBaselineVolume = targetVolume;
    }
    const target = getMeditationTargetVolume();
    const startVol = meditationPlayer.playing ? meditationCurrentVolume : 0;
    suppressMedAutoPauseUntilMs = Date.now() + 900;
    meditationPlayer.loop = true;
    meditationPlayer.volume = startVol;
    meditationCurrentVolume = startVol;
    meditationPlayer.play();
    if (target > 0.002) {
      rampMeditationVolume(
        startVol,
        target,
        1000,
        () => {
          if (
            isMeditationBreathWaveDesired &&
            !isMeditationDucked &&
            !isMeditationPaused &&
            !isMeditationClosingFade
          ) {
            startMeditationAmbientBreath(target);
          }
        },
        startVol < 0.002,
      );
    }
  } catch {
    // ignore
  }
}

/**
 * Smoothly fades ambient sound to zero before releasing lockscreen controls on mid-session mute,
 * avoiding an abrupt speaker pop or cut.
 */
export function muteZenMeditationSoundscape(durationMs = 240) {
  if (!meditationPlayer || !isMeditationSessionActive) return;
  if (!meditationPlayer.playing || meditationCurrentVolume < 0.005) {
    stopZenMeditationSoundscapeImmediately();
    return;
  }
  const muteOwner = meditationOwnerToken;
  isMeditationMutedTransition = true;
  isMeditationBreathWaveDesired = false;
  clearMeditationFade();
  try {
    rampMeditationVolume(meditationCurrentVolume, 0, durationMs, () => {
      if (isMeditationMutedTransition && muteOwner === meditationOwnerToken) {
        stopZenMeditationSoundscapeImmediately(muteOwner);
      }
    });
  } catch {
    stopZenMeditationSoundscapeImmediately(muteOwner);
  }
}

export function fadeOutZenMeditationSoundscape(
  durationMs = 3500,
  pauseOnComplete = true,
) {
  if (!meditationPlayer || !isMeditationSessionActive) return;
  isMeditationClosingFade = true;
  isMeditationMutedTransition = false;
  isMeditationBreathWaveDesired = false;
  stopMeditationWatchdog();
  try {
    rampMeditationVolume(meditationCurrentVolume, 0, durationMs, () => {
      try {
        if (meditationPlayer) {
          meditationPlayer.volume = 0;
          meditationCurrentVolume = 0;
          if (pauseOnComplete) {
            meditationPlayer.pause();
          }
        }
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

export function stopZenMeditationSoundscapeImmediately(ownerToken?: number) {
  if (ownerToken !== undefined && ownerToken !== meditationOwnerToken) {
    return;
  }
  clearMeditationFade();
  stopMeditationWatchdog();
  detachMeditationListener();
  isMeditationSessionActive = false;
  isMeditationPreRoll = false;
  isMeditationPaused = false;
  isMeditationClosingFade = false;
  isMeditationMutedTransition = false;
  isMeditationDucked = false;
  isMeditationBreathWaveDesired = false;
  suppressMedAutoPauseUntilMs = 0;
  suppressMedAutoResumeUntilMs = 0;
  meditationCurrentVolume = 0;
  try {
    if (meditationPlayer) {
      if (canUseLockScreenControls()) {
        meditationPlayer.setActiveForLockScreen(false);
      }
      meditationPlayer.volume = 0;
      meditationPlayer.pause();
    }
  } catch {
    // ignore
  }
}

export function releaseZenMeditationSoundscape(ownerToken?: number) {
  if (ownerToken !== undefined && ownerToken !== meditationOwnerToken) {
    return;
  }
  bellPlaybackGeneration += 1;
  clearMeditationFade();
  stopMeditationWatchdog();
  detachMeditationListener();
  isMeditationSessionActive = false;
  isMeditationPreRoll = false;
  isMeditationPaused = false;
  isMeditationClosingFade = false;
  isMeditationMutedTransition = false;
  isMeditationDucked = false;
  isMeditationBreathWaveDesired = false;
  suppressMedAutoPauseUntilMs = 0;
  suppressMedAutoResumeUntilMs = 0;
  meditationCurrentVolume = 0;
  if (bellPlayer) {
    try {
      bellPlayer.volume = 0;
    } catch {
      // ignore
    }
    disposePlayer(bellPlayer);
    bellPlayer = null;
  }
  if (meditationPlayer) {
    try {
      if (canUseLockScreenControls()) {
        meditationPlayer.setActiveForLockScreen(false);
      }
      meditationPlayer.volume = 0;
    } catch {
      // ignore
    }
    disposePlayer(meditationPlayer);
    meditationPlayer = null;
  }
}
