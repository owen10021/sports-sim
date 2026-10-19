/**
 * First-launch flow as a pure, deterministic state machine, plus the guidance, motion and
 * setup option tables the flow renders.
 *
 * Nothing here submits a command, touches the world or changes a rule. Guidance changes
 * teaching intensity only; Advanced Setup holds only presentation defaults.
 */
import {
  GAME_CAST_MODES,
  type GameCastMode,
  type GuidanceMode,
  type ProductPreferencesV1,
  type SetupState,
} from '../preferences/productPreferences';

export const ONBOARDING_STEPS = [
  'islaria',
  'welcome',
  'guidance',
  'franchise',
  'first_day',
  'complete',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Progress that exists only for this app launch (never persisted, never authoritative). */
export interface OnboardingSession {
  readonly stingFinished: boolean;
  readonly welcomeSeen: boolean;
  readonly guidanceChosen: boolean;
}

export interface OnboardingContext {
  readonly setup: SetupState;
  readonly preferences: ProductPreferencesV1 | null;
  readonly session: OnboardingSession;
}

export function onboardingStep(context: OnboardingContext): OnboardingStep {
  const { setup, preferences, session } = context;
  // The sting also covers the moment storage is still opening.
  if (setup.phase === 'loading' || !session.stingFinished) return 'islaria';
  // A repair state belongs to the Command Center, never to onboarding.
  if (setup.phase === 'repair') return 'complete';
  if (setup.phase === 'franchise_required') {
    if (!session.welcomeSeen) return 'welcome';
    if (!session.guidanceChosen) return 'guidance';
    return 'franchise';
  }
  if (setup.phase === 'career_required') return 'franchise';
  return preferences?.onboardingComplete === true ? 'complete' : 'first_day';
}

// --- Islaria sting ---------------------------------------------------------------------

export interface StingPlan {
  readonly durationMs: number;
  /** false = a still wordmark with no movement (Reduce Motion). */
  readonly animated: boolean;
  readonly skippable: true;
}

export function stingPlan(options: {
  firstLaunch: boolean;
  reduceMotion: boolean;
}): StingPlan {
  const { firstLaunch, reduceMotion } = options;
  if (reduceMotion)
    return {
      durationMs: firstLaunch ? 1200 : 600,
      animated: false,
      skippable: true,
    };
  return {
    durationMs: firstLaunch ? 2400 : 900,
    animated: true,
    skippable: true,
  };
}

// --- Guidance --------------------------------------------------------------------------

export const DEFAULT_GUIDANCE_MODE: GuidanceMode = 'guided';

export interface GuidanceOption {
  readonly mode: GuidanceMode;
  readonly title: string;
  readonly summary: string;
  readonly recommended: boolean;
}

const isRecommended = (mode: GuidanceMode): boolean =>
  mode === DEFAULT_GUIDANCE_MODE;

export const GUIDANCE_OPTIONS: readonly GuidanceOption[] = [
  {
    mode: 'guided',
    title: 'Guided GM',
    summary:
      'Clear explanations and teaching prompts as new systems appear. Best if running a football organization is new to you.',
    recommended: isRecommended('guided'),
  },
  {
    mode: 'light',
    title: 'Light Guidance',
    summary:
      'Explanations for important or unfamiliar systems, without frequent interruptions.',
    recommended: isRecommended('light'),
  },
  {
    mode: 'veteran',
    title: 'Veteran',
    summary:
      'Minimal teaching and denser screens. You already know how a front office works.',
    recommended: isRecommended('veteran'),
  },
];

export type TeachingImportance = 'core' | 'important' | 'routine';
export type TeachingDepth = 'full' | 'brief' | 'none';

/**
 * How much to teach about a system, given the player's mode, how important it is and how
 * many times they have already seen it. Never teaches more with repetition, and Guided
 * always teaches at least as much as Light, which teaches at least as much as Veteran.
 */
export function teachingDepth(
  mode: GuidanceMode,
  importance: TeachingImportance,
  timesSeen: number,
): TeachingDepth {
  const seen = Math.max(0, timesSeen);
  if (mode === 'guided') {
    if (importance === 'core') return seen < 3 ? 'full' : 'brief';
    if (importance === 'important') return seen < 2 ? 'full' : 'brief';
    return seen < 1 ? 'brief' : 'none';
  }
  if (mode === 'light') {
    if (importance === 'core') return seen < 1 ? 'full' : 'none';
    if (importance === 'important') return seen < 1 ? 'brief' : 'none';
    return 'none';
  }
  return importance === 'core' && seen < 1 ? 'brief' : 'none';
}

// --- Franchise setup -------------------------------------------------------------------

export function syntheticNotice(isDevelopmentBuild: boolean): string | null {
  return isDevelopmentBuild
    ? 'Development build: the clubs and people here are synthetic acceptance content, not real.'
    : null;
}

export type MotionChoice = 'system' | 'reduce' | 'full';

export function motionOverrideFor(choice: MotionChoice): boolean | null {
  return choice === 'system' ? null : choice === 'reduce';
}

export function motionChoiceFor(override: boolean | null): MotionChoice {
  return override === null ? 'system' : override ? 'reduce' : 'full';
}

export interface SetupChoice<V extends string> {
  readonly value: V;
  readonly label: string;
}

export type AdvancedSetupSection =
  | {
      readonly id: 'gameCastMode';
      readonly title: string;
      readonly description: string;
      readonly options: readonly SetupChoice<GameCastMode>[];
    }
  | {
      readonly id: 'motion';
      readonly title: string;
      readonly description: string;
      readonly options: readonly SetupChoice<MotionChoice>[];
    };

const GAME_CAST_LABEL: Readonly<Record<GameCastMode, string>> = {
  fast_sim: 'Fast Sim',
  condensed: 'Condensed',
  full: 'Full GameCast',
};

/** Only currently supported, non-authoritative presentation defaults. */
export const ADVANCED_SETUP: readonly AdvancedSetupSection[] = [
  {
    id: 'gameCastMode',
    title: 'Game presentation',
    description:
      'How games are shown. The outcome is the same in every style; this only changes how much you watch.',
    options: GAME_CAST_MODES.map((value) => ({
      value,
      label: GAME_CAST_LABEL[value],
    })),
  },
  {
    id: 'motion',
    title: 'Motion',
    description: 'How much the app animates.',
    options: [
      { value: 'system', label: 'Follow iPhone setting' },
      { value: 'reduce', label: 'Reduce motion' },
      { value: 'full', label: 'Full motion' },
    ],
  },
];
