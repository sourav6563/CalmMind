/**
 * calmMind content config — single source of truth for techniques & practices.
 * Wellness framing only (no clinical claims).
 */

export type BreathCue = "left" | "right";

export type BreathPhase = {
  /** Display label shown inside the orb. */
  label: string;
  /** Phase duration in seconds. */
  seconds: number;
  /** Target orb scale for this phase (1 = deflated, 1.18 = inflated). */
  scale: number;
  /** Hold phases get a gentle micro-pulse so the orb never feels frozen. */
  hold?: boolean;
  /** Optional nostril cue for alternate-nostril breathing. */
  cue?: BreathCue;
};

export type TechniqueIcon =
  | "leaf"
  | "box"
  | "waves"
  | "wind"
  | "lotus"
  | "moon"
  | "channels"
  | "breath"
  | "scan"
  | "heart"
  | "focus"
  | "flower";

export type BadgeColor =
  | "sage"
  | "cyan"
  | "blue"
  | "lavender"
  | "peach"
  | "blush"
  | "amber";

export type Technique = {
  id: string;
  name: string;
  category: string;
  tagline: string;
  benefit: string;
  bestFor: string;
  whenToUse?: string;
  feeling?: string;
  rhythmSummary?: string;
  estimatedMinutes: number;
  badgeColor: BadgeColor;
  phases: BreathPhase[];
  cyclesDefault: number;
  cycleOptions: number[];
  icon: TechniqueIcon;
  orbTint: { core: string; glow: string };
  howTo: string[];
  handHint?: string;
};

export type Meditation = {
  id: string;
  name: string;
  category: string;
  tagline: string;
  benefit: string;
  bestFor: string;
  whenToUse?: string;
  badgeColor: BadgeColor;
  durations: number[];
  durationDefault: number;
  prompts: string[];
  icon: TechniqueIcon;
  orbTint: { core: string; glow: string };
  howTo: string[];
  focusAnchor?: string;
  postureTips?: string[];
};

const INFLATED = 1.18;
const DEFLATED = 1;

const ZEN_BREATHE_TINT = { core: "#4E7158", glow: "#D8E8DC" } as const;
const ZEN_MEDITATE_TINT = { core: "#C98A5B", glow: "#FDECE0" } as const;

export const TECHNIQUES: Technique[] = [
  {
    id: "calm",
    name: "Calm Breathing",
    category: "Relax",
    tagline: "Gently unwind and let tension go",
    benefit: "Relaxes your body and mind",
    bestFor: "Daily stress, tension, or feeling tired",
    whenToUse: "Daily stress, mild tension, or whenever you need to slow down",
    feeling: "Daily Tension",
    rhythmSummary: "4s In · 6s Out",
    estimatedMinutes: 2,
    badgeColor: "sage",
    phases: [
      { label: "Inhale", seconds: 4, scale: INFLATED },
      { label: "Exhale", seconds: 6, scale: DEFLATED },
    ],
    cyclesDefault: 12,
    cycleOptions: [6, 12, 30, 0],
    icon: "leaf",
    orbTint: ZEN_BREATHE_TINT,
    howTo: [
      "Breathe in slowly through your nose for 4 seconds",
      "Breathe out gently for 6 seconds",
      "Relax your shoulders every time you breathe out",
    ],
  },
  {
    id: "physiological-sigh",
    name: "Physiological Sigh",
    category: "Relief",
    tagline: "Instant calm when stress hits hard",
    benefit: "Quickly eases sudden stress or tension",
    bestFor: "Sudden overwhelm, restlessness, or intense stress",
    whenToUse: "Sudden overwhelm or when you need a quick reset",
    feeling: "Quick Relief",
    rhythmSummary: "In 3s · In+ 1.5s · Out 8s",
    estimatedMinutes: 1,
    badgeColor: "amber",
    phases: [
      { label: "Inhale", seconds: 3, scale: 1.12 },
      { label: "Inhale +", seconds: 1.5, scale: INFLATED },
      { label: "Exhale", seconds: 8, scale: DEFLATED },
    ],
    cyclesDefault: 5,
    cycleOptions: [5, 10, 24, 0],
    icon: "breath",
    orbTint: ZEN_BREATHE_TINT,
    howTo: [
      "Take a deep breath in through your nose",
      "Take one small extra sniff at the top to fill your lungs",
      "Breathe out very slowly through your mouth for 8 seconds",
    ],
  },
  {
    id: "box",
    name: "Box Breathing",
    category: "Focus",
    tagline: "Reset focus and stay steady",
    benefit: "Makes your mind steady and focused",
    bestFor: "Work, study, or busy days",
    whenToUse: "Work stress, exams, meetings, or a scattered mind",
    feeling: "Need Focus",
    rhythmSummary: "4s In · 4s Hold · 4s Out · 4s Hold",
    estimatedMinutes: 2,
    badgeColor: "cyan",
    phases: [
      { label: "Inhale", seconds: 4, scale: INFLATED },
      { label: "Hold", seconds: 4, scale: INFLATED, hold: true },
      { label: "Exhale", seconds: 4, scale: DEFLATED },
      { label: "Hold", seconds: 4, scale: DEFLATED, hold: true },
    ],
    cyclesDefault: 8,
    cycleOptions: [4, 8, 18, 0],
    icon: "box",
    orbTint: ZEN_BREATHE_TINT,
    howTo: [
      "Breathe in slowly for 4 seconds",
      "Hold your breath gently for 4 seconds",
      "Breathe out for 4 seconds, then pause gently for 4 seconds",
    ],
  },
  {
    id: "four-seven-eight",
    name: "4 - 7 - 8",
    category: "Sleep",
    tagline: "Drift easily into deep sleep",
    benefit: "Slows down thoughts for deep rest and sleep",
    bestFor: "Trouble sleeping or too many thoughts at night",
    whenToUse: "Bedtime, late-night thoughts, or trouble falling asleep",
    feeling: "Can’t Sleep",
    rhythmSummary: "4s In · 7s Hold · 8s Out",
    estimatedMinutes: 1,
    badgeColor: "blue",
    phases: [
      { label: "Inhale", seconds: 4, scale: INFLATED },
      { label: "Hold", seconds: 7, scale: INFLATED, hold: true },
      { label: "Exhale", seconds: 8, scale: DEFLATED },
    ],
    cyclesDefault: 4,
    cycleOptions: [4, 6, 8],
    icon: "moon",
    orbTint: ZEN_BREATHE_TINT,
    howTo: [
      "Keep your tongue softly behind your top teeth and breathe in for 4 seconds",
      "Hold your breath comfortably for 7 seconds (do not force)",
      "Breathe out softly through your lips for 8 seconds (4 to 8 rounds only)",
    ],
  },
  {
    id: "slow",
    name: "Slow Breathing",
    category: "Steady",
    tagline: "Quiet your nerves and slow down",
    benefit: "Steadies your breathing and calms your body",
    bestFor: "Restlessness, tension, or heavy stress",
    whenToUse: "Restlessness, busy thoughts, or feeling overwhelmed",
    feeling: "Overwhelmed",
    rhythmSummary: "5s In · 5s Out",
    estimatedMinutes: 2,
    badgeColor: "lavender",
    phases: [
      { label: "Inhale", seconds: 5, scale: INFLATED },
      { label: "Exhale", seconds: 5, scale: DEFLATED },
    ],
    cyclesDefault: 12,
    cycleOptions: [6, 12, 30, 0],
    icon: "wind",
    orbTint: ZEN_BREATHE_TINT,
    howTo: [
      "Breathe in calmly through your nose for 5 seconds",
      "Without holding, breathe out smoothly for 5 seconds",
      "Keep a soft, steady rhythm like a gentle wave",
    ],
  },
  {
    id: "alternate-nostril",
    name: "Alternate Nostril",
    category: "Balance",
    tagline: "Balance energy and clear your head",
    benefit: "Brings calm balance to a busy mind",
    bestFor: "Overthinking, evening tiredness, or before meditation",
    whenToUse: "Overthinking, evening tiredness, or a noisy mind",
    feeling: "Brain Fog",
    rhythmSummary: "4s In · 4s Out · alternating",
    estimatedMinutes: 2,
    badgeColor: "peach",
    phases: [
      { label: "Inhale", seconds: 4, scale: INFLATED, cue: "left" },
      { label: "Exhale", seconds: 4, scale: DEFLATED, cue: "right" },
      { label: "Inhale", seconds: 4, scale: INFLATED, cue: "right" },
      { label: "Exhale", seconds: 4, scale: DEFLATED, cue: "left" },
    ],
    cyclesDefault: 8,
    cycleOptions: [4, 8, 18, 0],
    icon: "channels",
    orbTint: ZEN_BREATHE_TINT,
    howTo: [
      "Rest your thumb and ring finger lightly near your nose",
      "Close one side gently at a time as the circle guides you",
      "Keep every breath soft, light, and unforced",
    ],
    handHint: "Rest your thumb and ring finger lightly near your nose.",
  },
  // Compatibility alias for coherent
  {
    id: "coherent",
    name: "Calm Breathing",
    category: "Balance",
    tagline: "Smooth balanced rhythm",
    benefit: "Everyday calm",
    bestFor: "Morning reset or work breaks",
    estimatedMinutes: 2,
    badgeColor: "sage",
    phases: [
      { label: "Inhale", seconds: 5.5, scale: INFLATED },
      { label: "Exhale", seconds: 5.5, scale: DEFLATED },
    ],
    cyclesDefault: 11,
    cycleOptions: [5, 11, 27, 0],
    icon: "leaf",
    orbTint: ZEN_BREATHE_TINT,
    howTo: ["Follow the gentle rise and fall of the circle"],
  },
];

export const MEDITATIONS: Meditation[] = [
  {
    id: "silent",
    name: "Silent Meditation",
    category: "Stillness",
    tagline: "Quiet sitting with no spoken guide",
    benefit: "Rest your mind in peace",
    bestFor: "Daily quiet time on your own",
    whenToUse: "Daily quiet time, prayer, or sitting in silence",
    badgeColor: "cyan",
    durations: [5, 10, 15, 20],
    durationDefault: 5,
    icon: "lotus",
    orbTint: ZEN_MEDITATE_TINT,
    prompts: [
      "Rest in stillness",
      "Observe thoughts passing like clouds",
      "Return to this moment",
      "Silence is your anchor",
    ],
    howTo: [
      "Sit upright comfortably and soften your eyes",
      "Rest quietly without trying to control thoughts or sounds",
      "Let thoughts pass like clouds and return to stillness",
    ],
    focusAnchor: "Rest in quiet stillness, witnessing thoughts pass like clouds.",
  },
  {
    id: "breath-awareness",
    name: "Breath Awareness",
    category: "Calm",
    tagline: "Gentle focus on your natural breath",
    benefit: "Calm a wandering mind",
    bestFor: "Daily calm and quiet focus",
    whenToUse: "When your mind feels busy and needs a gentle rest",
    badgeColor: "sage",
    durations: [5, 10, 15, 20],
    durationDefault: 5,
    icon: "wind",
    orbTint: ZEN_MEDITATE_TINT,
    prompts: [
      "Notice the breath as it is",
      "Feel the belly rise and fall",
      "Let each exhale soften you",
      "When the mind wanders, return gently",
      "Nothing to fix — just breathe",
    ],
    howTo: [
      "Sit comfortably with your hands relaxed",
      "Notice your breath moving naturally — no need to force it",
      "When thoughts wander, gently return to your breath",
    ],
    focusAnchor: "Rest your attention on the natural rise and fall of your breath.",
  },
  {
    id: "body-scan",
    name: "Body Scan",
    category: "Relax",
    tagline: "Relax your body from head to toe",
    benefit: "Release body tension",
    bestFor: "Tired muscles, evening rest, or bedtime",
    whenToUse: "Tired muscles, evening wind-down, or preparing for sleep",
    badgeColor: "peach",
    durations: [5, 10, 15, 20],
    durationDefault: 5,
    icon: "scan",
    orbTint: ZEN_MEDITATE_TINT,
    prompts: [
      "Notice your feet resting on the earth…",
      "Release any tension in your legs and hips…",
      "Soften the belly and chest…",
      "Let the shoulders drop naturally…",
      "Relax the jaw, temples, and forehead…",
      "Rest in whole-body awareness…",
    ],
    howTo: [
      "Lie down or sit comfortably with arms relaxed",
      "Move your attention slowly from your head down to your toes",
      "Soften any tight area gently as you breathe out",
    ],
    focusAnchor: "Feel sensations from head to toes, letting go of any tightness.",
  },
  {
    id: "loving-kindness",
    name: "Loving Kindness",
    category: "Kindness",
    tagline: "Send warmth to yourself and others",
    benefit: "Warmth and peace of mind",
    bestFor: "Hard days, stress, or heavy feelings",
    whenToUse: "Hard days, heavy feelings, or soothing stress",
    badgeColor: "blush",
    durations: [5, 10, 15, 20],
    durationDefault: 5,
    icon: "heart",
    orbTint: ZEN_MEDITATE_TINT,
    prompts: [
      "May I be calm and at ease",
      "May the people I love be safe and well",
      "May everyone here be free from suffering",
      "May all beings be calm and at peace",
    ],
    howTo: [
      "Sit comfortably and rest a hand gently over your heart",
      "Repeat quietly: May I feel calm, safe, and at ease",
      "Slowly send those warm wishes to loved ones and everyone",
    ],
    focusAnchor: "Silently repeat warm wishes of peace and ease for yourself and others.",
  },
  {
    id: "open-awareness",
    name: "Open Awareness",
    category: "Clarity",
    tagline: "Let sounds and thoughts pass freely",
    benefit: "Let go of overthinking and feel clear",
    bestFor: "Busy minds, overthinking, or feeling stuck",
    whenToUse: "Overthinking, feeling stuck, or clearing a busy mind",
    badgeColor: "lavender",
    durations: [5, 10, 15, 20],
    durationDefault: 5,
    icon: "flower",
    orbTint: ZEN_MEDITATE_TINT,
    prompts: [
      "Open your awareness to all sounds around you",
      "Notice the vast space holding everything",
      "Rest as the gentle observer",
      "Everything rises and dissolves naturally",
    ],
    howTo: [
      "Sit relaxed and open your ears to the sounds around you",
      "Let sounds, feelings, and thoughts pass like clouds",
      "Do not fight any thought — just watch quietly",
    ],
    focusAnchor: "Listen softly to all sounds around you and rest as a calm observer.",
  },
  {
    id: "yoga-nidra",
    name: "Yoga Nidra",
    category: "Deep Rest",
    tagline: "Deep rest for body and mind",
    benefit: "Restores energy like deep sleep",
    bestFor: "Tiredness, poor sleep, or afternoon rest",
    whenToUse: "Tiredness, poor sleep, or an afternoon rest",
    badgeColor: "blue",
    durations: [10, 15, 20, 30],
    durationDefault: 10,
    icon: "moon",
    orbTint: ZEN_MEDITATE_TINT,
    prompts: [
      "Lie down comfortably and let your whole body settle…",
      "Stay awake and aware as the body falls into deep rest…",
      "Travel your awareness gently through your body…",
      "Feel sensations of heaviness and lightness…",
      "Rest effortlessly in the quiet space within…",
      "Awaken gently, feeling completely refreshed…",
    ],
    howTo: [
      "Lie flat on your back with arms relaxed",
      "Follow the voice gently without trying hard",
      "Let your body rest deeply while your mind stays calmly awake",
    ],
    focusAnchor: "Lie still, let the body fall into deep rest while your awareness stays softly awake.",
  },
  // Compatibility alias
  {
    id: "focused-attention",
    name: "Focused Attention",
    category: "Focus",
    tagline: "Count each breath from one to ten",
    benefit: "Train sharp focus",
    bestFor: "Deep work or clearing brain fog",
    whenToUse: "Deep work or clearing brain fog",
    badgeColor: "blue",
    durations: [5, 10, 15, 20],
    durationDefault: 5,
    icon: "focus",
    orbTint: ZEN_MEDITATE_TINT,
    prompts: [
      "Gently settle in",
      "Follow your breath",
      "Count breath gently",
      "Softly begin again",
      "Rest in calm stillness",
    ],
    howTo: [
      "Sit alert and feel the crisp touch of air at the tip of your nose.",
      "Quietly count each full breath cycle from 1 up to 10.",
      "If your mind wanders, gently begin again at 1 without self-criticism.",
    ],
    focusAnchor: "Gently count each breath from one to ten, restarting softly if distracted.",
  },
];

export function getTechnique(id: string | undefined): Technique | undefined {
  if (!id) return undefined;
  return (
    TECHNIQUES.find((t) => t.id === id) ??
    (id === "coherent" ? TECHNIQUES[0] : undefined)
  );
}

export function getMeditation(id: string | undefined): Meditation | undefined {
  if (!id) return undefined;
  return MEDITATIONS.find((m) => m.id === id);
}
