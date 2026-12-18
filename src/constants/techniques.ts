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
  | "flower"
  | "enso";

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
  /** Optional concise hand-mudra tip for alternate-nostril breathing. */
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
      "Sit comfortably with relaxed shoulders and a soft belly",
      "Breathe in slowly through your nose for 4 seconds",
      "Breathe out gently for 6 seconds and let your body relax",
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
      "Breathe in smoothly through your nose for 5 seconds",
      "Without holding, breathe out softly for 5 seconds",
      "Keep a calm, steady flow like a gentle wave",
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
      "Breathe in slowly through your nose for 4 seconds",
      "Hold your breath gently for 4 seconds without tensing up",
      "Breathe out for 4 seconds, then pause softly for 4 seconds",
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
      "Breathe in steadily through your nose for 3 seconds",
      "Without breathing out, take one small extra sniff in through your nose",
      "Breathe out slowly through your mouth for 8 seconds like a soft sigh",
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
      "Breathe in quietly through your nose for 4 seconds",
      "Hold your breath gently for 7 seconds — never force it",
      "Breathe out slowly through your mouth for 8 seconds (stop if dizzy)",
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
      "Rest your left hand on your lap and bring your right hand near your nose",
      "Follow the circle: breathe in one side, then switch to breathe out the other",
      "Keep every breath light, quiet, and unforced",
    ],
    handHint:
      "Right thumb closes right nostril · Ring finger closes left nostril.",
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
      "Notice breath as it is",
      "Feel belly rise & fall",
      "Let each exhale soften",
      "Gently return to breath",
      "Nothing to fix — breathe",
    ],
    howTo: [
      "Sit comfortably with your hands relaxed and eyes gently closed",
      "Notice your natural breath at your nose or belly without forcing it",
      "When your mind wanders, calmly bring it back to your breath",
    ],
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
      "Soften eyes & jaw",
      "Drop your shoulders",
      "Relax arms, chest & belly",
      "Rest hips & legs heavy",
      "Soften feet & toes",
      "Rest in whole-body calm",
    ],
    howTo: [
      "Lie down or sit comfortably with your arms relaxed and eyes closed",
      "Move your attention slowly from your forehead down to your toes",
      "Notice any tightness and let it soften gently as you breathe out",
    ],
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
      "May I be safe & at ease",
      "May loved ones be well",
      "Wish peace to others",
      "Peace to all beings",
    ],
    howTo: [
      "Sit comfortably with your eyes closed and a soft, open heart",
      "Silently wish yourself well: “May I be safe, calm, and at peace”",
      "Slowly send that same warm wish to loved ones, others, and everyone",
    ],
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
      "Hear sounds pass softly",
      "Feel open body space",
      "Thoughts pass like clouds",
      "Rest in open presence",
    ],
    howTo: [
      "Sit comfortably with eyes closed and let your awareness open to all sounds",
      "Let sounds, feelings, and thoughts come and go like clouds in the sky",
      "If you get lost in thought, simply notice it and rest back in openness",
    ],
  },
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
      "Thoughts pass like clouds",
      "Return to this moment",
      "Silence is your anchor",
    ],
    howTo: [
      "Sit comfortably with relaxed shoulders and gently close your eyes",
      "Rest quietly without trying to stop your thoughts",
      "Let thoughts and sounds pass like clouds until the closing bell",
    ],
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
      "Settle & let body sink",
      "Hold your quiet resolve",
      "Soften through the body",
      "Sense heavy & light",
      "Rest in deep stillness",
      "Awaken slowly & softly",
    ],
    howTo: [
      "Lie flat on your back with a pillow or light blanket if comfortable",
      "Hold a quiet positive wish for yourself, then relax each body part in mind",
      "Let your body rest deeply while your mind stays calmly awake until the bell",
    ],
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
