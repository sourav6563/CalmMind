import { AudioPlayer, createAudioPlayer, type AudioSource } from 'expo-audio';
import { AppState } from 'react-native';

import { configureAudioMode, isAudioModeConfigured, preloadAudioAsset } from './zen-chime';

/**
 * Modular Guided Meditation Voice Engine (5, 10, 15, 20 min)
 *
 * Uses short, studio-mastered atomic voice clips combined with weighted,
 * duration-aware mindful silence so a single compact set of clips (~3.7 MB)
 * powers every duration cleanly and always finishes right before the closing bell.
 */

export type GuidedClipSpec = {
  id: string;
  asset: AudioSource;
  durationSec: number;
  prompt: string;
};

export type ScheduledVoiceCue = {
  id: string;
  atSecond: number;
  durationSec: number;
  prompt: string;
  asset: AudioSource;
};

const BODY_SCAN_CLIPS: Record<string, GuidedClipSpec> = {
  '01-welcome': {
    id: '01-welcome',
    asset: require('../../assets/sounds/body-scan/01-welcome.mp3'),
    durationSec: 39.75,
    prompt: 'Gently settle in',
  },
  '02-arrive': {
    id: '02-arrive',
    asset: require('../../assets/sounds/body-scan/02-arrive.mp3'),
    durationSec: 26.10,
    prompt: 'Rest in this moment',
  },
  '03-breath': {
    id: '03-breath',
    asset: require('../../assets/sounds/body-scan/03-breath.mp3'),
    durationSec: 45.43,
    prompt: 'Follow your breath',
  },
  '04-forehead': {
    id: '04-forehead',
    asset: require('../../assets/sounds/body-scan/04-forehead.mp3'),
    durationSec: 22.99,
    prompt: 'Smooth your forehead',
  },
  '05-face-jaw': {
    id: '05-face-jaw',
    asset: require('../../assets/sounds/body-scan/05-face-jaw.mp3'),
    durationSec: 30.00,
    prompt: 'Soften eyes & jaw',
  },
  '06-neck-shoulders': {
    id: '06-neck-shoulders',
    asset: require('../../assets/sounds/body-scan/06-neck-shoulders.mp3'),
    durationSec: 32.23,
    prompt: 'Drop your shoulders',
  },
  '07-arms-hands': {
    id: '07-arms-hands',
    asset: require('../../assets/sounds/body-scan/07-arms-hands.mp3'),
    durationSec: 32.48,
    prompt: 'Relax arms & hands',
  },
  '08-chest': {
    id: '08-chest',
    asset: require('../../assets/sounds/body-scan/08-chest.mp3'),
    durationSec: 24.57,
    prompt: 'Soften your chest',
  },
  '09-stomach': {
    id: '09-stomach',
    asset: require('../../assets/sounds/body-scan/09-stomach.mp3'),
    durationSec: 23.49,
    prompt: 'Soften your belly',
  },
  '10-hips-pelvis': {
    id: '10-hips-pelvis',
    asset: require('../../assets/sounds/body-scan/10-hips-pelvis.mp3'),
    durationSec: 32.53,
    prompt: 'Rest heavy & supported',
  },
  '11-legs-ankles': {
    id: '11-legs-ankles',
    asset: require('../../assets/sounds/body-scan/11-legs-ankles.mp3'),
    durationSec: 33.78,
    prompt: 'Relax legs & ankles',
  },
  '12-feet-toes': {
    id: '12-feet-toes',
    asset: require('../../assets/sounds/body-scan/12-feet-toes.mp3'),
    durationSec: 31.20,
    prompt: 'Soften feet & toes',
  },
  '13-whole-body': {
    id: '13-whole-body',
    asset: require('../../assets/sounds/body-scan/13-whole-body.mp3'),
    durationSec: 41.10,
    prompt: 'Feel your whole body',
  },
  '14-anchor': {
    id: '14-anchor',
    asset: require('../../assets/sounds/body-scan/14-anchor.mp3'),
    durationSec: 23.16,
    prompt: 'Rest in calm stillness',
  },
  '15-return': {
    id: '15-return',
    asset: require('../../assets/sounds/body-scan/15-return.mp3'),
    durationSec: 63.85,
    prompt: 'Return gently & smile',
  },
};

const BREATH_AWARENESS_CLIPS: Record<string, GuidedClipSpec> = {
  '01-welcome': {
    id: '01-welcome',
    asset: require('../../assets/sounds/breath-awareness/01-welcome.mp3'),
    durationSec: 43.5,
    prompt: 'Gently settle in',
  },
  '02-natural-breath': {
    id: '02-natural-breath',
    asset: require('../../assets/sounds/breath-awareness/02-natural-breath.mp3'),
    durationSec: 35.76,
    prompt: 'Let breath flow freely',
  },
  '03-anchor': {
    id: '03-anchor',
    asset: require('../../assets/sounds/breath-awareness/03-anchor.mp3'),
    durationSec: 42.7,
    prompt: 'Rest on your breath',
  },
  '04-watching': {
    id: '04-watching',
    asset: require('../../assets/sounds/breath-awareness/04-watching.mp3'),
    durationSec: 38.76,
    prompt: 'Feel breath in & out',
  },
  '05-wandering-1': {
    id: '05-wandering-1',
    asset: require('../../assets/sounds/breath-awareness/05-wandering-1.mp3'),
    durationSec: 37.93,
    prompt: 'Gently return to breath',
  },
  '06-soften-effort': {
    id: '06-soften-effort',
    asset: require('../../assets/sounds/breath-awareness/06-soften-effort.mp3'),
    durationSec: 31.51,
    prompt: 'Let go of all effort',
  },
  '07-wandering-2': {
    id: '07-wandering-2',
    asset: require('../../assets/sounds/breath-awareness/07-wandering-2.mp3'),
    durationSec: 18.02,
    prompt: 'Stay softly with breath',
  },
  '08-stillness': {
    id: '08-stillness',
    asset: require('../../assets/sounds/breath-awareness/08-stillness.mp3'),
    durationSec: 22.85,
    prompt: 'Rest in calm rhythm',
  },
  '09-return': {
    id: '09-return',
    asset: require('../../assets/sounds/breath-awareness/09-return.mp3'),
    durationSec: 63.3,
    prompt: 'Return gently & smile',
  },
};

const LOVING_KINDNESS_CLIPS: Record<string, GuidedClipSpec> = {
  '01-welcome': {
    id: '01-welcome',
    asset: require('../../assets/sounds/loving-kindness/01-welcome.mp3'),
    durationSec: 45.28,
    prompt: 'Hand softly on heart',
  },
  '02-heart-breath': {
    id: '02-heart-breath',
    asset: require('../../assets/sounds/loving-kindness/02-heart-breath.mp3'),
    durationSec: 39.69,
    prompt: 'Feel warmth in chest',
  },
  '03-wishes-self': {
    id: '03-wishes-self',
    asset: require('../../assets/sounds/loving-kindness/03-wishes-self.mp3'),
    durationSec: 44.33,
    prompt: 'May I be safe & calm',
  },
  '04-loved-one': {
    id: '04-loved-one',
    asset: require('../../assets/sounds/loving-kindness/04-loved-one.mp3'),
    durationSec: 61.27,
    prompt: 'May you be safe & well',
  },
  '05-neutral-person': {
    id: '05-neutral-person',
    asset: require('../../assets/sounds/loving-kindness/05-neutral-person.mp3'),
    durationSec: 55.8,
    prompt: 'Wish peace to others',
  },
  '06-soften-effort': {
    id: '06-soften-effort',
    asset: require('../../assets/sounds/loving-kindness/06-soften-effort.mp3'),
    durationSec: 21.68,
    prompt: 'Rest in soft kindness',
  },
  '07-all-beings': {
    id: '07-all-beings',
    asset: require('../../assets/sounds/loving-kindness/07-all-beings.mp3'),
    durationSec: 57.29,
    prompt: 'Peace to all beings',
  },
  '08-heart-stillness': {
    id: '08-heart-stillness',
    asset: require('../../assets/sounds/loving-kindness/08-heart-stillness.mp3'),
    durationSec: 24.55,
    prompt: 'Rest in warm stillness',
  },
  '09-return': {
    id: '09-return',
    asset: require('../../assets/sounds/loving-kindness/09-return.mp3'),
    durationSec: 59.5,
    prompt: 'Return gently & smile',
  },
};

const OPEN_AWARENESS_CLIPS: Record<string, GuidedClipSpec> = {
  '01-welcome': {
    id: '01-welcome',
    asset: require('../../assets/sounds/open-awareness/01-welcome.mp3'),
    durationSec: 44.66,
    prompt: 'Gently settle in',
  },
  '02-sounds': {
    id: '02-sounds',
    asset: require('../../assets/sounds/open-awareness/02-sounds.mp3'),
    durationSec: 46.7,
    prompt: 'Hear sounds pass softly',
  },
  '03-spacious-body': {
    id: '03-spacious-body',
    asset: require('../../assets/sounds/open-awareness/03-spacious-body.mp3'),
    durationSec: 32.36,
    prompt: 'Feel open body space',
  },
  '04-thoughts-clouds': {
    id: '04-thoughts-clouds',
    asset: require('../../assets/sounds/open-awareness/04-thoughts-clouds.mp3'),
    durationSec: 55.75,
    prompt: 'Thoughts pass like clouds',
  },
  '05-open-sky': {
    id: '05-open-sky',
    asset: require('../../assets/sounds/open-awareness/05-open-sky.mp3'),
    durationSec: 21.59,
    prompt: 'Rest like wide open sky',
  },
  '06-soften-effort': {
    id: '06-soften-effort',
    asset: require('../../assets/sounds/open-awareness/06-soften-effort.mp3'),
    durationSec: 29.49,
    prompt: 'Nothing to hold or fix',
  },
  '07-pure-presence': {
    id: '07-pure-presence',
    asset: require('../../assets/sounds/open-awareness/07-pure-presence.mp3'),
    durationSec: 21.69,
    prompt: 'Rest in open presence',
  },
  '08-stillness': {
    id: '08-stillness',
    asset: require('../../assets/sounds/open-awareness/08-stillness.mp3'),
    durationSec: 27.91,
    prompt: 'Rest simply as witness',
  },
  '09-return': {
    id: '09-return',
    asset: require('../../assets/sounds/open-awareness/09-return.mp3'),
    durationSec: 68.21,
    prompt: 'Return gently & smile',
  },
};

const YOGA_NIDRA_CLIPS: Record<string, GuidedClipSpec> = {
  '01-welcome': {
    id: '01-welcome',
    asset: require('../../assets/sounds/yoga-nidra/01-welcome.mp3'),
    durationSec: 107.36,
    prompt: 'Settle & let body sink',
  },
  '02-sankalpa-body': {
    id: '02-sankalpa-body',
    asset: require('../../assets/sounds/yoga-nidra/02-sankalpa-body.mp3'),
    durationSec: 79.11,
    prompt: 'Hold your quiet intention',
  },
  '03-rotation-right': {
    id: '03-rotation-right',
    asset: require('../../assets/sounds/yoga-nidra/03-rotation-right.mp3'),
    durationSec: 108.47,
    prompt: 'Relax your right side',
  },
  '04-rotation-left-back': {
    id: '04-rotation-left-back',
    asset: require('../../assets/sounds/yoga-nidra/04-rotation-left-back.mp3'),
    durationSec: 176.10,
    prompt: 'Whole body resting deep',
  },
  '05-breath-navel': {
    id: '05-breath-navel',
    asset: require('../../assets/sounds/yoga-nidra/05-breath-navel.mp3'),
    durationSec: 117.07,
    prompt: 'Watch breath at navel',
  },
  '06-heaviness-lightness': {
    id: '06-heaviness-lightness',
    asset: require('../../assets/sounds/yoga-nidra/06-heaviness-lightness.mp3'),
    durationSec: 54.52,
    prompt: 'Sense heavy & light',
  },
  '07-chidakasha-space': {
    id: '07-chidakasha-space',
    asset: require('../../assets/sounds/yoga-nidra/07-chidakasha-space.mp3'),
    durationSec: 71.45,
    prompt: 'Rest behind closed eyes',
  },
  '08-deep-rest-anchor': {
    id: '08-deep-rest-anchor',
    asset: require('../../assets/sounds/yoga-nidra/08-deep-rest-anchor.mp3'),
    durationSec: 40.86,
    prompt: 'Rest in deep stillness',
  },
  '09-awakening-return': {
    id: '09-awakening-return',
    asset: require('../../assets/sounds/yoga-nidra/09-awakening-return.mp3'),
    durationSec: 112.26,
    prompt: 'Awaken slowly & softly',
  },
};

// Express sequence fallback if a deep-linked duration is under 8 minutes (e.g. 5 min)
const BODY_SCAN_EXPRESS_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.6],
  ['03-breath', 0.8],
  ['05-face-jaw', 0.9],
  ['06-neck-shoulders', 1.0],
  ['09-stomach', 0.9],
  ['12-feet-toes', 1.2],
  ['15-return', 0.0],
];

// Complete 15-part head-to-toe Body Scan for 10, 15, and 20-minute sessions
const BODY_SCAN_FULL_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.50],
  ['02-arrive', 0.60],
  ['03-breath', 0.90],
  ['04-forehead', 1.00],
  ['05-face-jaw', 1.00],
  ['06-neck-shoulders', 1.00],
  ['07-arms-hands', 1.00],
  ['08-chest', 1.00],
  ['09-stomach', 1.00],
  ['10-hips-pelvis', 1.00],
  ['11-legs-ankles', 1.00],
  ['12-feet-toes', 1.00],
  ['13-whole-body', 1.50],
  ['14-anchor', 1.70],
  ['15-return', 0.0],
];

// 5-minute Breath Awareness: 6 core clips (~3.5m speech + ~1.3m mindful silence)
const BREATH_AWARENESS_EXPRESS_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.40],
  ['02-natural-breath', 0.50],
  ['03-anchor', 0.80],
  ['04-watching', 1.80],
  ['05-wandering-1', 2.20],
  ['09-return', 0.00],
];

// 10, 15, and 20-minute Breath Awareness: all 9 clips with balanced stillness anchors
const BREATH_AWARENESS_FULL_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.60],
  ['02-natural-breath', 0.80],
  ['03-anchor', 1.10],
  ['04-watching', 1.40],
  ['05-wandering-1', 1.50],
  ['06-soften-effort', 1.60],
  ['07-wandering-2', 1.75],
  ['08-stillness', 1.90],
  ['09-return', 0.00],
];

// 5-minute Loving Kindness: 5 core clips (~4.2m speech + ~35s mindful pauses)
const LOVING_KINDNESS_EXPRESS_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.60],
  ['03-wishes-self', 1.00],
  ['04-loved-one', 1.20],
  ['07-all-beings', 1.40],
  ['09-return', 0.00],
];

// 10, 15, and 20-minute Loving Kindness: all 9 clips with balanced heart-stillness
const LOVING_KINDNESS_FULL_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.60],
  ['02-heart-breath', 0.80],
  ['03-wishes-self', 1.10],
  ['04-loved-one', 1.35],
  ['05-neutral-person', 1.45],
  ['06-soften-effort', 1.55],
  ['07-all-beings', 1.70],
  ['08-heart-stillness', 1.90],
  ['09-return', 0.00],
];

// 5-minute Open Awareness: 5 core clips (~3.7m speech + ~1.1m mindful pauses)
const OPEN_AWARENESS_EXPRESS_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.50],
  ['02-sounds', 0.80],
  ['04-thoughts-clouds', 1.00],
  ['05-open-sky', 1.20],
  ['09-return', 0.00],
];

// 10, 15, and 20-minute Open Awareness: all 9 clips with balanced sky-like presence
const OPEN_AWARENESS_FULL_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.60],
  ['02-sounds', 0.85],
  ['03-spacious-body', 1.05],
  ['04-thoughts-clouds', 1.35],
  ['05-open-sky', 1.40],
  ['06-soften-effort', 1.55],
  ['07-pure-presence', 1.75],
  ['08-stillness', 1.90],
  ['09-return', 0.00],
];

// 10-minute Yoga Nidra: 5 core NSDR clips (~7.8m speech + ~2.0m mindful silence)
const YOGA_NIDRA_10MIN_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.50],
  ['02-sankalpa-body', 0.80],
  ['05-breath-navel', 1.00],
  ['06-heaviness-lightness', 1.20],
  ['09-awakening-return', 0.00],
];

// 15-minute Yoga Nidra: 7 core clips with full body rotation (~11.8m speech + ~3.0m silence)
const YOGA_NIDRA_15MIN_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.40],
  ['02-sankalpa-body', 0.60],
  ['03-rotation-right', 0.80],
  ['04-rotation-left-back', 0.90],
  ['06-heaviness-lightness', 1.20],
  ['07-chidakasha-space', 1.60],
  ['09-awakening-return', 0.00],
];

// 20 and 30-minute Yoga Nidra: all 9 clips with balanced deep stillness anchors
const YOGA_NIDRA_FULL_WEIGHTS: [string, number][] = [
  ['01-welcome', 0.55],
  ['02-sankalpa-body', 0.70],
  ['03-rotation-right', 0.85],
  ['04-rotation-left-back', 1.15],
  ['05-breath-navel', 1.30],
  ['06-heaviness-lightness', 1.45],
  ['07-chidakasha-space', 1.65],
  ['08-deep-rest-anchor', 1.85],
  ['09-awakening-return', 0.00],
];

export function hasGuidedVoice(practiceId: string): boolean {
  return (
    practiceId === 'body-scan' ||
    practiceId === 'breath-awareness' ||
    practiceId === 'loving-kindness' ||
    practiceId === 'open-awareness' ||
    practiceId === 'yoga-nidra'
  );
}

// Maximum pause caps for opening intro transitions so 15/20-minute sessions
// flow smoothly right from the start and channel extra silence into the deeper stillness.
const BODY_SCAN_OPENING_CAPS: Record<string, number> = {
  '01-welcome': 6,
  '02-arrive': 8,
};

const BREATH_OPENING_CAPS: Record<string, number> = {
  '01-welcome': 8,
  '02-natural-breath': 10,
  '03-anchor': 14,
};

const LOVING_KINDNESS_OPENING_CAPS: Record<string, number> = {
  '01-welcome': 8,
  '02-heart-breath': 10,
  '03-wishes-self': 14,
};

const OPEN_AWARENESS_OPENING_CAPS: Record<string, number> = {
  '01-welcome': 8,
  '02-sounds': 10,
  '03-spacious-body': 12,
};

const YOGA_NIDRA_OPENING_CAPS: Record<string, number> = {
  '01-welcome': 8,
  '02-sankalpa-body': 10,
  '03-rotation-right': 10,
};

/**
 * Builds an exact second-by-second schedule for guided meditation sessions
 * (5, 10, 15, 20, or 30 min).
 *
 * Bell & voice choreography:
 * - 0:00: Warm opening singing bowl blooms cleanly in open space
 * - 0:06: Guided voice enters softly once the opening bowl settles
 * - totalSeconds - 8s: Closing voice finishes cleanly
 * - totalSeconds - 5s: Warm closing singing bowl rings as Zen Music fades out
 * - totalSeconds: Session completes peacefully
 */
export function buildGuidedSchedule(
  practiceId: string,
  durationMinutes: number,
): ScheduledVoiceCue[] {
  let clips: Record<string, GuidedClipSpec>;
  let sequence: [string, number][];
  let openingCaps: Record<string, number>;

  if (practiceId === 'body-scan') {
    clips = BODY_SCAN_CLIPS;
    sequence =
      durationMinutes < 8 ? BODY_SCAN_EXPRESS_WEIGHTS : BODY_SCAN_FULL_WEIGHTS;
    openingCaps = BODY_SCAN_OPENING_CAPS;
  } else if (practiceId === 'breath-awareness') {
    clips = BREATH_AWARENESS_CLIPS;
    sequence =
      durationMinutes < 8
        ? BREATH_AWARENESS_EXPRESS_WEIGHTS
        : BREATH_AWARENESS_FULL_WEIGHTS;
    openingCaps = BREATH_OPENING_CAPS;
  } else if (practiceId === 'loving-kindness') {
    clips = LOVING_KINDNESS_CLIPS;
    sequence =
      durationMinutes < 8
        ? LOVING_KINDNESS_EXPRESS_WEIGHTS
        : LOVING_KINDNESS_FULL_WEIGHTS;
    openingCaps = LOVING_KINDNESS_OPENING_CAPS;
  } else if (practiceId === 'open-awareness') {
    clips = OPEN_AWARENESS_CLIPS;
    sequence =
      durationMinutes < 8
        ? OPEN_AWARENESS_EXPRESS_WEIGHTS
        : OPEN_AWARENESS_FULL_WEIGHTS;
    openingCaps = OPEN_AWARENESS_OPENING_CAPS;
  } else if (practiceId === 'yoga-nidra') {
    clips = YOGA_NIDRA_CLIPS;
    sequence =
      durationMinutes < 12
        ? YOGA_NIDRA_10MIN_WEIGHTS
        : durationMinutes < 18
          ? YOGA_NIDRA_15MIN_WEIGHTS
          : YOGA_NIDRA_FULL_WEIGHTS;
    openingCaps = YOGA_NIDRA_OPENING_CAPS;
  } else {
    return [];
  }

  const effectiveMinutes =
    practiceId === 'yoga-nidra'
      ? Math.max(10, durationMinutes)
      : Math.max(1, durationMinutes);
  const totalSeconds = Math.max(60, Math.round(effectiveMinutes * 60));
  const leadInSeconds = 6;
  const closingPadSeconds = 8;

  const totalSpeechSec = sequence.reduce(
    (sum, [id]) => sum + (clips[id]?.durationSec ?? 0),
    0,
  );
  const availableSilence = Math.max(
    0,
    totalSeconds - leadInSeconds - closingPadSeconds - totalSpeechSec,
  );

  // Two-pass weighted distribution so capped intro pauses seamlessly pass their
  // remaining silence budget into the deeper stillness blocks.
  const totalWeight = sequence.reduce((sum, [, w]) => sum + w, 0);
  const pauses = sequence.map(([, w]) =>
    totalWeight > 0 ? availableSilence * (w / totalWeight) : 0,
  );

  // Scale intro caps gently on 15/20/30-min sessions so early cues breathe
  // naturally and late stillness stretches avoid abrupt multi-minute spikes.
  const capScale =
    effectiveMinutes >= 25
      ? 2.6
      : effectiveMinutes >= 18
        ? 2.2
        : effectiveMinutes >= 14
          ? 1.5
          : 1.0;

  let overflowSilence = 0;
  let uncappedWeight = 0;
  for (let i = 0; i < sequence.length; i++) {
    const [id, weight] = sequence[i];
    const baseCap = openingCaps[id];
    const cap = baseCap !== undefined ? Math.round(baseCap * capScale) : undefined;
    if (cap !== undefined && pauses[i] > cap) {
      overflowSilence += pauses[i] - cap;
      pauses[i] = cap;
    } else if (weight > 0) {
      uncappedWeight += weight;
    }
  }

  if (overflowSilence > 0 && uncappedWeight > 0) {
    for (let i = 0; i < sequence.length; i++) {
      const [id, weight] = sequence[i];
      if (openingCaps[id] === undefined && weight > 0) {
        pauses[i] += overflowSilence * (weight / uncappedWeight);
      }
    }
  }

  const schedule: ScheduledVoiceCue[] = [];
  let cursor = leadInSeconds;

  for (let i = 0; i < sequence.length; i++) {
    const [id] = sequence[i];
    const clip = clips[id];
    if (!clip) continue;
    schedule.push({
      id: clip.id,
      atSecond: Math.round(cursor),
      durationSec: clip.durationSec,
      prompt: clip.prompt,
      asset: clip.asset,
    });
    cursor += clip.durationSec + pauses[i];
  }

  return schedule;
}

// ── Guided Voice Playback Controller (expo-audio) ───────────────────────

// Calibrated for warm, intimate listening even near full phone/headphone volume (~ -26.8 dBFS),
// keeping ~14.4 dB clean separation above the gentle 0.08 ducked ambient bed (~ -44.5 dBFS).
const GUIDED_VOICE_GAIN = 0.42;

let voicePlayer: AudioPlayer | null = null;
let preloadedVoiceAsset: AudioSource | null = null;
let voiceStatusSub: { remove: () => void } | null = null;
let finishSafetyTimer: ReturnType<typeof setTimeout> | null = null;
let voiceFadeTimer: ReturnType<typeof setInterval> | null = null;
let activeVoiceFadeStep: (() => void) | null = null;
let voiceFadeGen = 0;
let isVoiceSpeaking = false;
let isVoicePaused = false;
let isVoiceMuted = false;
let activeCueSpec: ScheduledVoiceCue | null = null;
let cueAudioStarted = false;
let activeStartCallback: (() => void) | null = null;
let activeFinishCallback: (() => void) | null = null;
let remainingClipMs = 0;
let cueBaseElapsedMs = 0;
let clipStartedAtMs = 0;
let clipReplacedAtMs = 0;
let clipGeneration = 0;
let voiceOwnerToken = 0;

function disposeVoicePlayer(player: AudioPlayer | null) {
  if (!player) return;
  try {
    player.volume = 0;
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

function clearVoiceFade() {
  voiceFadeGen += 1;
  activeVoiceFadeStep = null;
  if (voiceFadeTimer) {
    clearInterval(voiceFadeTimer);
    voiceFadeTimer = null;
  }
}

/**
 * Advances any active voice fade using native playback status callbacks so
 * Android Doze/lockscreen timer throttling can never leave voice stuck at volume 0.
 */
export function tickActiveVoiceFade() {
  activeVoiceFadeStep?.();
}

function fadeVoiceVolume(
  toVolume: number,
  durationMs = 160,
  waitForPlayback = false,
  onComplete?: () => void,
) {
  clearVoiceFade();
  const player = voicePlayer;
  if (!player) {
    onComplete?.();
    return;
  }
  const clampedTo = Math.max(0, Math.min(1, toVolume));
  let startVol = clampedTo;
  try {
    startVol = typeof player.volume === 'number' ? player.volume : 0;
  } catch {
    startVol = 0;
  }
  const isAppActive = AppState.currentState === 'active';
  if (
    !isAppActive ||
    durationMs <= 0 ||
    (!waitForPlayback && Math.abs(clampedTo - startVol) < 0.005)
  ) {
    try {
      player.volume = clampedTo;
    } catch {
      // ignore
    }
    onComplete?.();
    return;
  }

  let hasStarted = !waitForPlayback;
  let settleHoldDone = !waitForPlayback;
  let settleHoldTicks = 0;
  const requiredSettleTicks = waitForPlayback ? 4 : 0; // ~80ms silent AudioTrack warm-up before climbing
  let waitTicks = 0;
  const maxWaitTicks = 45; // Up to ~900ms buffer wait after cold start or replace()
  let startedAt = Date.now();
  const myClipGen = clipGeneration;
  const myFadeGen = voiceFadeGen;

  const stepFade = () => {
    if (
      myFadeGen !== voiceFadeGen ||
      myClipGen !== clipGeneration ||
      player !== voicePlayer
    ) {
      if (myFadeGen === voiceFadeGen) {
        clearVoiceFade();
      }
      return;
    }

    // If screen locks mid-fade, snap cleanly to target so JS throttling never silences voice or delays pause
    if (AppState.currentState !== 'active') {
      clearVoiceFade();
      try {
        player.volume = clampedTo;
      } catch {
        // ignore
      }
      onComplete?.();
      return;
    }

    if (!hasStarted) {
      if (player.playing || waitTicks >= maxWaitTicks) {
        hasStarted = true;
        settleHoldTicks = 1;
        // Let ExoPlayer/AudioTrack emit silent warmup frames at 0.000 before climbing
        try {
          player.volume = startVol;
        } catch {
          clearVoiceFade();
        }
        return;
      }
      waitTicks += 1;
      try {
        player.volume = startVol;
      } catch {
        clearVoiceFade();
      }
      return;
    }

    if (!settleHoldDone) {
      if (settleHoldTicks < requiredSettleTicks) {
        settleHoldTicks += 1;
        try {
          player.volume = startVol;
        } catch {
          clearVoiceFade();
        }
        return;
      }
      settleHoldDone = true;
      startedAt = Date.now();
    }

    const p = Math.min(1, (Date.now() - startedAt) / durationMs);
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * p);
    const next = startVol + (clampedTo - startVol) * eased;
    try {
      player.volume = next;
    } catch {
      clearVoiceFade();
      return;
    }
    if (p >= 1) {
      clearVoiceFade();
      onComplete?.();
    }
  };

  activeVoiceFadeStep = stepFade;
  voiceFadeTimer = setInterval(stepFade, 20);
}

function clearVoiceTimer() {
  if (finishSafetyTimer) {
    clearTimeout(finishSafetyTimer);
    finishSafetyTimer = null;
  }
}

function detachVoiceListener() {
  if (voiceStatusSub) {
    try {
      voiceStatusSub.remove();
    } catch {
      // ignore
    }
    voiceStatusSub = null;
  }
}

function completeCurrentClip() {
  clearVoiceTimer();
  const wasSpeaking = isVoiceSpeaking;
  isVoiceSpeaking = false;
  isVoicePaused = false;
  cueAudioStarted = false;
  activeCueSpec = null;
  activeStartCallback = null;
  remainingClipMs = 0;
  cueBaseElapsedMs = 0;
  const cb = activeFinishCallback;
  activeFinishCallback = null;
  if (wasSpeaking && cb) {
    cb();
  }
}

export function prepareGuidedVoice(
  muted = false,
  firstCueAsset?: AudioSource,
): number {
  voiceOwnerToken += 1;
  clipGeneration += 1;
  isVoiceMuted = muted;
  isVoicePaused = false;
  isVoiceSpeaking = false;
  cueAudioStarted = false;
  activeCueSpec = null;
  activeStartCallback = null;
  activeFinishCallback = null;
  cueBaseElapsedMs = 0;
  remainingClipMs = 0;
  preloadedVoiceAsset = null;
  clearVoiceFade();
  clearVoiceTimer();

  if (firstCueAsset && !muted) {
    preloadAudioAsset(firstCueAsset);
    try {
      if (!voicePlayer) {
        voicePlayer = createAudioPlayer(firstCueAsset, {
          keepAudioSessionActive: true,
          updateInterval: 250,
        });
      } else {
        voicePlayer.pause();
        voicePlayer.replace(firstCueAsset);
      }
      voicePlayer.loop = false;
      voicePlayer.volume = 0;
      preloadedVoiceAsset = firstCueAsset;
    } catch {
      preloadedVoiceAsset = null;
    }
  }

  return voiceOwnerToken;
}

function attachVoiceStatusListener(player: AudioPlayer) {
  if (voiceStatusSub) return;
  try {
    voiceStatusSub = player.addListener('playbackStatusUpdate', (status) => {
      activeVoiceFadeStep?.();
      // Ignore any stale finish event emitted right after replacing sources
      if (
        !isVoiceSpeaking ||
        isVoicePaused ||
        isVoiceMuted ||
        !cueAudioStarted ||
        Date.now() - clipReplacedAtMs < 1200
      ) {
        return;
      }
      if (status.didJustFinish) {
        completeCurrentClip();
      }
    });
  } catch {
    // Safety timer handles finish if listener is unavailable
  }
}

function startCueAudioAtOffset(
  cue: ScheduledVoiceCue,
  myGen: number,
  offsetSec = 0,
) {
  const beginPlay = () => {
    try {
      if (
        myGen !== clipGeneration ||
        !isVoiceSpeaking ||
        isVoicePaused ||
        isVoiceMuted
      ) {
        return;
      }
      clipReplacedAtMs = Date.now();
      const isPreloadedTarget = !!voicePlayer && preloadedVoiceAsset === cue.asset;
      preloadedVoiceAsset = null;

      const clampedOffset = Math.max(0, offsetSec);
      if (!voicePlayer) {
        voicePlayer = createAudioPlayer(cue.asset, {
          keepAudioSessionActive: true,
          updateInterval: 250,
        });
        voicePlayer.loop = false;
      } else if (isPreloadedTarget) {
        voicePlayer.pause();
        voicePlayer.loop = false;
        if (clampedOffset <= 0.25) {
          try {
            if (voicePlayer.currentTime > 0.05) {
              void voicePlayer.seekTo(0).catch(() => {});
            }
          } catch {
            // Ignore seek errors before player finishes loading
          }
        }
      } else {
        voicePlayer.pause();
        voicePlayer.replace(cue.asset);
        voicePlayer.loop = false;
      }

      attachVoiceStatusListener(voicePlayer);
      clearVoiceFade();
      voicePlayer.volume = 0;

      if (clampedOffset > 0.25 && clampedOffset < cue.durationSec - 0.4) {
        try {
          void voicePlayer.seekTo(clampedOffset).catch(() => {});
        } catch {
          // ignore seek error before load
        }
      }

      cueAudioStarted = true;
      if (AppState.currentState === 'active') {
        voicePlayer.volume = 0;
        voicePlayer.play();
        fadeVoiceVolume(GUIDED_VOICE_GAIN, clampedOffset <= 0.25 ? 240 : 160, true);
      } else {
        // Screen locked / backgrounded: never leave voice at 0 waiting on throttled JS timers
        voicePlayer.volume = GUIDED_VOICE_GAIN;
        voicePlayer.play();
      }
      const startCb = activeStartCallback;
      activeStartCallback = null;
      startCb?.();
    } catch {
      if (myGen === clipGeneration) {
        completeCurrentClip();
      }
    }
  };

  if (isAudioModeConfigured('doNotMix')) {
    beginPlay();
  } else {
    void configureAudioMode('doNotMix').then(beginPlay);
  }
}

export function playGuidedVoiceCue(
  cue: ScheduledVoiceCue,
  options?: {
    isMuted?: boolean;
    onStart?: () => void;
    onFinish?: () => void;
  },
) {
  try {
    if (options?.isMuted !== undefined) {
      isVoiceMuted = options.isMuted;
    }

    // Reuse a single persistent AudioPlayer with keepAudioSessionActive so
    // switching voice clips never interrupts or deactivates the ambient soundscape.
    clearVoiceTimer();
    clearVoiceFade();
    const myGen = ++clipGeneration;
    isVoiceSpeaking = true;
    isVoicePaused = false;
    activeCueSpec = cue;
    cueAudioStarted = false;
    cueBaseElapsedMs = 0;
    clipStartedAtMs = Date.now();
    activeStartCallback = options?.onStart ?? null;
    activeFinishCallback = options?.onFinish ?? null;
    remainingClipMs = Math.ceil((cue.durationSec + 0.8) * 1000);

    finishSafetyTimer = setTimeout(() => {
      if (myGen === clipGeneration) {
        completeCurrentClip();
      }
    }, remainingClipMs);

    // Avoid decoding MP3s or grabbing audio focus while muted; unmuting resumes at live offset.
    if (isVoiceMuted) {
      return;
    }

    startCueAudioAtOffset(cue, myGen, 0);
  } catch {
    completeCurrentClip();
  }
}

export function pauseGuidedVoice(options?: { immediate?: boolean }) {
  if (!isVoiceSpeaking || isVoicePaused) {
    if (options?.immediate && voicePlayer && isVoiceSpeaking) {
      clearVoiceFade();
      try {
        voicePlayer.volume = 0;
        voicePlayer.pause();
      } catch {
        // ignore
      }
    }
    return;
  }
  isVoicePaused = true;
  clearVoiceFade();
  clearVoiceTimer();
  const elapsed = Math.max(0, Date.now() - clipStartedAtMs);
  cueBaseElapsedMs += elapsed;
  remainingClipMs = Math.max(500, remainingClipMs - elapsed);
  if (!voicePlayer || !cueAudioStarted) {
    return;
  }
  try {
    const currentVol = typeof voicePlayer.volume === 'number' ? voicePlayer.volume : 0;
    if (
      options?.immediate ||
      AppState.currentState !== 'active' ||
      isVoiceMuted ||
      !voicePlayer.playing ||
      currentVol < 0.01
    ) {
      voicePlayer.volume = 0;
      voicePlayer.pause();
      return;
    }
    fadeVoiceVolume(0, 140, false, () => {
      if (!isVoicePaused) return;
      try {
        if (voicePlayer) {
          voicePlayer.volume = 0;
          voicePlayer.pause();
        }
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

export function resumeGuidedVoice() {
  if (!isVoiceSpeaking || !isVoicePaused) return;
  isVoicePaused = false;
  clipStartedAtMs = Date.now();
  const myGen = clipGeneration;
  clearVoiceTimer();
  finishSafetyTimer = setTimeout(() => {
    if (myGen === clipGeneration) {
      completeCurrentClip();
    }
  }, remainingClipMs);

  if (isVoiceMuted || !activeCueSpec) {
    return;
  }
  if (!cueAudioStarted) {
    startCueAudioAtOffset(activeCueSpec, myGen, cueBaseElapsedMs / 1000);
    return;
  }
  try {
    if (voicePlayer) {
      clearVoiceFade();
      const alreadyPlaying = !!voicePlayer.playing;
      if (AppState.currentState !== 'active') {
        voicePlayer.volume = GUIDED_VOICE_GAIN;
        if (!alreadyPlaying) {
          voicePlayer.play();
        }
      } else {
        if (!alreadyPlaying) {
          voicePlayer.volume = 0;
          voicePlayer.play();
        }
        fadeVoiceVolume(GUIDED_VOICE_GAIN, 160, !alreadyPlaying);
      }
    }
  } catch {
    // ignore
  }
}

export function setGuidedVoiceMuted(muted: boolean) {
  isVoiceMuted = muted;
  clearVoiceFade();
  try {
    if (muted) {
      if (!voicePlayer) return;
      const currentVol = typeof voicePlayer.volume === 'number' ? voicePlayer.volume : 0;
      if (
        AppState.currentState === 'active' &&
        isVoiceSpeaking &&
        !isVoicePaused &&
        voicePlayer.playing &&
        currentVol >= 0.01
      ) {
        fadeVoiceVolume(0, 140, false, () => {
          if (!isVoiceMuted && !isVoicePaused) return;
          try {
            if (voicePlayer) {
              voicePlayer.volume = 0;
              voicePlayer.pause();
            }
          } catch {
            // ignore
          }
        });
      } else {
        voicePlayer.volume = 0;
        voicePlayer.pause();
      }
      return;
    }

    if (isVoiceSpeaking && !isVoicePaused && activeCueSpec) {
      const myGen = clipGeneration;
      if (!cueAudioStarted) {
        const liveElapsedSec =
          (cueBaseElapsedMs + Math.max(0, Date.now() - clipStartedAtMs)) / 1000;
        startCueAudioAtOffset(activeCueSpec, myGen, liveElapsedSec);
      } else if (voicePlayer) {
        const alreadyPlaying = !!voicePlayer.playing;
        if (AppState.currentState !== 'active') {
          voicePlayer.volume = GUIDED_VOICE_GAIN;
          if (!alreadyPlaying) {
            voicePlayer.play();
          }
        } else {
          if (!alreadyPlaying) {
            voicePlayer.volume = 0;
            voicePlayer.play();
          }
          fadeVoiceVolume(GUIDED_VOICE_GAIN, 160, !alreadyPlaying);
        }
      }
    }
  } catch {
    // ignore
  }
}

export function isGuidedVoiceCurrentlySpeaking(): boolean {
  return isVoiceSpeaking && !isVoiceMuted;
}

export function stopGuidedVoiceImmediately(ownerToken?: number) {
  if (ownerToken !== undefined && ownerToken !== voiceOwnerToken) {
    return;
  }
  clipGeneration += 1;
  clearVoiceFade();
  clearVoiceTimer();
  detachVoiceListener();
  isVoiceSpeaking = false;
  isVoicePaused = false;
  cueAudioStarted = false;
  activeCueSpec = null;
  activeStartCallback = null;
  activeFinishCallback = null;
  remainingClipMs = 0;
  cueBaseElapsedMs = 0;
  preloadedVoiceAsset = null;
  try {
    if (voicePlayer) {
      voicePlayer.volume = 0;
      voicePlayer.pause();
    }
  } catch {
    // ignore
  }
}

export function releaseGuidedVoice(ownerToken?: number) {
  if (ownerToken !== undefined && ownerToken !== voiceOwnerToken) {
    return;
  }
  stopGuidedVoiceImmediately(ownerToken);
  preloadedVoiceAsset = null;
  if (voicePlayer) {
    disposeVoicePlayer(voicePlayer);
    voicePlayer = null;
  }
}
