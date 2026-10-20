import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveReduceMotion } from '../src/accessibility/reduceMotion';
import {
  ADVANCED_SETUP,
  GUIDANCE_OPTIONS,
  ONBOARDING_STEPS,
  motionChoiceFor,
  motionOverrideFor,
  onboardingStep,
  stingPlan,
  syntheticNotice,
  teachingDepth,
  type OnboardingContext,
  type TeachingDepth,
} from '../src/onboarding/onboardingModel';
import { HELP_TOPICS, findHelpTopic } from '../src/onboarding/helpCatalog';
import { describeRecovery } from '../src/product/recoveryNotice';
import {
  defaultPreferencesFor,
  GUIDANCE_MODES,
  type ProductPreferencesV1,
  type SetupState,
} from '../src/preferences/productPreferences';
import { PACKAGE_F_PLAYABLE_FRANCHISES } from '../src/product/productCareerConfig';

const NORTHFIELD = PACKAGE_F_PLAYABLE_FRANCHISES[0]!;

const prefs = (
  over: Partial<ProductPreferencesV1> = {},
): ProductPreferencesV1 => ({
  ...defaultPreferencesFor(NORTHFIELD),
  ...over,
});

const ready = (p: ProductPreferencesV1): SetupState => ({
  phase: 'ready',
  preferences: p,
});

const ctx = (over: Partial<OnboardingContext> = {}): OnboardingContext => ({
  setup: { phase: 'franchise_required' },
  preferences: null,
  session: { stingFinished: true, welcomeSeen: false, guidanceChosen: false },
  ...over,
});

describe('onboarding state machine', () => {
  it('lists the steps in the approved order', () => {
    expect(ONBOARDING_STEPS).toEqual([
      'islaria',
      'welcome',
      'guidance',
      'franchise',
      'complete',
    ]);
  });

  it('shows the Islaria sting first, and while storage is still opening', () => {
    expect(
      onboardingStep(
        ctx({
          setup: { phase: 'loading' },
          session: {
            stingFinished: true,
            welcomeSeen: false,
            guidanceChosen: false,
          },
        }),
      ),
    ).toBe('islaria');
    expect(
      onboardingStep(
        ctx({
          session: {
            stingFinished: false,
            welcomeSeen: false,
            guidanceChosen: false,
          },
        }),
      ),
    ).toBe('islaria');
  });

  it('walks a brand-new player welcome -> guidance -> franchise', () => {
    expect(onboardingStep(ctx())).toBe('welcome');
    expect(
      onboardingStep(
        ctx({
          session: {
            stingFinished: true,
            welcomeSeen: true,
            guidanceChosen: false,
          },
        }),
      ),
    ).toBe('guidance');
    expect(
      onboardingStep(
        ctx({
          session: {
            stingFinished: true,
            welcomeSeen: true,
            guidanceChosen: true,
          },
        }),
      ),
    ).toBe('franchise');
  });

  it('resumes at franchise setup when a club was chosen but the career was never created', () => {
    const p = prefs();
    expect(
      onboardingStep(
        ctx({
          setup: { phase: 'career_required', preferences: p },
          preferences: p,
        }),
      ),
    ).toBe('franchise');
  });

  it('hands a fresh career straight to Today', () => {
    const p = prefs();
    expect(onboardingStep(ctx({ setup: ready(p), preferences: p }))).toBe(
      'complete',
    );
  });

  it('is complete once onboarding is done, and never replays for a returning player', () => {
    const p = prefs({ onboardingComplete: true });
    expect(onboardingStep(ctx({ setup: ready(p), preferences: p }))).toBe(
      'complete',
    );
  });

  it('leaves a repair state to the Command Center rather than trapping the player in onboarding', () => {
    expect(
      onboardingStep(
        ctx({
          setup: { phase: 'repair', reason: 'stored selection unreadable' },
        }),
      ),
    ).toBe('complete');
  });

  it('is a pure function of its input', () => {
    const input = ctx();
    expect(onboardingStep(input)).toBe(onboardingStep(structuredClone(input)));
  });

  it('keeps first launch short and never submits football commands', () => {
    const flow = readFileSync(
      join(__dirname, '..', 'src', 'onboarding', 'WelcomeFlow.tsx'),
      'utf8',
    );
    expect(flow).not.toMatch(
      /\.submit\(|\.advance\(|\.continue\(|\.continueToBoundary\(/,
    );
    expect(flow).toMatch(/startCareer/);
    expect(flow).not.toMatch(
      /Why this game is different|Development build|synthetic/i,
    );
    expect(flow).not.toContain('DIFFERENT');
  });
});

describe('Islaria sting', () => {
  it('is longer on first launch and abbreviated on repeat launches', () => {
    const first = stingPlan({ firstLaunch: true, reduceMotion: false });
    const repeat = stingPlan({ firstLaunch: false, reduceMotion: false });
    expect(first.durationMs).toBeGreaterThan(repeat.durationMs);
    expect(first.animated && repeat.animated).toBe(true);
  });

  it('is always skippable', () => {
    for (const firstLaunch of [true, false])
      for (const reduceMotion of [true, false])
        expect(stingPlan({ firstLaunch, reduceMotion }).skippable).toBe(true);
  });

  it('is static and brief under Reduce Motion', () => {
    for (const firstLaunch of [true, false]) {
      const reduced = stingPlan({ firstLaunch, reduceMotion: true });
      const full = stingPlan({ firstLaunch, reduceMotion: false });
      expect(reduced.animated).toBe(false);
      expect(reduced.durationMs).toBeLessThan(full.durationMs);
      expect(reduced.durationMs).toBeGreaterThan(0);
    }
  });
});

describe('Reduce Motion resolution', () => {
  it('follows the system unless the player chose', () => {
    expect(resolveReduceMotion(true, null)).toBe(true);
    expect(resolveReduceMotion(false, null)).toBe(false);
  });

  it('lets the player override the system either way', () => {
    expect(resolveReduceMotion(false, true)).toBe(true);
    expect(resolveReduceMotion(true, false)).toBe(false);
  });

  it('maps the three motion choices to the stored override and back', () => {
    expect(motionOverrideFor('system')).toBeNull();
    expect(motionOverrideFor('reduce')).toBe(true);
    expect(motionOverrideFor('full')).toBe(false);
    for (const choice of ['system', 'reduce', 'full'] as const)
      expect(motionChoiceFor(motionOverrideFor(choice))).toBe(choice);
  });
});

describe('guidance modes', () => {
  it('offers exactly the three approved modes, each described', () => {
    expect(GUIDANCE_OPTIONS.map((o) => o.mode)).toEqual([...GUIDANCE_MODES]);
    expect(GUIDANCE_OPTIONS.map((o) => o.title)).toEqual([
      'Guided GM',
      'Light Guidance',
      'Veteran',
    ]);
    GUIDANCE_OPTIONS.forEach((o) =>
      expect(o.summary.length).toBeGreaterThan(20),
    );
  });

  it('recommends the default mode', () => {
    const recommended = GUIDANCE_OPTIONS.filter((o) => o.recommended).map(
      (o) => o.mode,
    );
    expect(recommended).toEqual([
      defaultPreferencesFor(NORTHFIELD).guidanceMode,
    ]);
  });

  const rank: Record<TeachingDepth, number> = { none: 0, brief: 1, full: 2 };
  const importances = ['core', 'important', 'routine'] as const;

  it('teaches more in Guided than Light, and more in Light than Veteran, for every case', () => {
    for (const importance of importances)
      for (let seen = 0; seen < 8; seen += 1) {
        const g = rank[teachingDepth('guided', importance, seen)];
        const l = rank[teachingDepth('light', importance, seen)];
        const v = rank[teachingDepth('veteran', importance, seen)];
        expect(g).toBeGreaterThanOrEqual(l);
        expect(l).toBeGreaterThanOrEqual(v);
      }
  });

  it('never teaches more the more often something has been seen', () => {
    for (const mode of GUIDANCE_MODES)
      for (const importance of importances)
        for (let seen = 0; seen < 8; seen += 1)
          expect(
            rank[teachingDepth(mode, importance, seen + 1)],
          ).toBeLessThanOrEqual(rank[teachingDepth(mode, importance, seen)]);
  });

  it('Guided explains core systems in full the first time; Veteran barely interrupts', () => {
    expect(teachingDepth('guided', 'core', 0)).toBe('full');
    expect(teachingDepth('veteran', 'important', 0)).toBe('none');
    expect(teachingDepth('veteran', 'routine', 0)).toBe('none');
    expect(teachingDepth('light', 'routine', 0)).toBe('none');
  });

  it('changes teaching only: the function takes no world, rules or difficulty', () => {
    expect(teachingDepth.length).toBe(3);
  });
});

describe('franchise setup', () => {
  it('identifies synthetic acceptance content in development builds only', () => {
    expect(syntheticNotice(true)).toMatch(/synthetic/i);
    expect(syntheticNotice(false)).toBeNull();
  });

  it('Advanced Setup offers only non-authoritative presentation options', () => {
    expect(ADVANCED_SETUP.map((s) => s.id)).toEqual(['gameCastMode', 'motion']);
    expect(ADVANCED_SETUP[0]!.options.map((o) => o.value)).toEqual([
      'fast_sim',
      'condensed',
      'full',
    ]);
    expect(ADVANCED_SETUP[1]!.options.map((o) => o.value)).toEqual([
      'system',
      'reduce',
      'full',
    ]);
    const text = JSON.stringify(ADVANCED_SETUP).toLowerCase();
    for (const forbidden of [
      'difficulty',
      'salary cap',
      'rules',
      'injury',
      'seed',
      'rating',
    ])
      expect(text).not.toContain(forbidden);
  });
});

describe('GM Academy help catalog', () => {
  it('has a stable, unique set of topics', () => {
    expect(HELP_TOPICS.map((t) => t.id)).toEqual([
      'command-center',
      'needs-you',
      'continue',
      'authority',
      'information',
      'saving',
      'guidance',
    ]);
    expect(new Set(HELP_TOPICS.map((t) => t.id)).size).toBe(HELP_TOPICS.length);
  });

  it('answers all three permanent questions for every topic', () => {
    for (const topic of HELP_TOPICS) {
      expect(topic.title.length, topic.id).toBeGreaterThan(2);
      expect(topic.meaning.length, topic.id).toBeGreaterThan(30);
      expect(topic.matters.length, topic.id).toBeGreaterThan(30);
      expect(topic.determined.length, topic.id).toBeGreaterThan(30);
    }
  });

  it('never talks about hidden truth or implementation internals', () => {
    const text = JSON.stringify(HELP_TOPICS).toLowerCase();
    for (const forbidden of [
      'latent',
      'hidden rating',
      'true rating',
      'rng',
      'random seed',
      'hidden truth',
    ])
      expect(text).not.toContain(forbidden);
  });

  it('is immutable static content that can be looked up by id', () => {
    expect(Object.isFrozen(HELP_TOPICS)).toBe(true);
    HELP_TOPICS.forEach((t) => expect(Object.isFrozen(t)).toBe(true));
    expect(findHelpTopic('continue')?.title).toBe('Continue');
    expect(findHelpTopic('nope')).toBeNull();
  });
});

describe('recovery notice', () => {
  it('says nothing when nothing was recovered', () => {
    expect(describeRecovery(null)).toBeNull();
  });

  it('explains falling back to an older verified snapshot in plain words', () => {
    const notice = describeRecovery({
      action: 'FELL_BACK_TO_PREVIOUS_SNAPSHOT',
      previousActiveRevision: 12,
      restoredRevision: 11,
      reasons: ['newest snapshot failed verification'],
    })!;
    expect(notice.title).toMatch(/earlier save|older save/i);
    expect(notice.message).toMatch(/verified/i);
    expect(notice.message).toMatch(/1 step|one step|1 command/i);
    expect(notice.detail).toContain('newest snapshot failed verification');
  });

  it('explains a repair from replay and a missing save differently', () => {
    const repaired = describeRecovery({
      action: 'REPAIRED_LATEST_FROM_REPLAY',
      previousActiveRevision: 2,
      restoredRevision: 2,
      reasons: ['hash mismatch'],
    })!;
    const none = describeRecovery({
      action: 'NO_VERIFIED_SNAPSHOT',
      previousActiveRevision: null,
      restoredRevision: null,
      reasons: ['nothing readable'],
    })!;
    expect(repaired.title).not.toBe(none.title);
    expect(repaired.tone).toBe('warning');
    expect(none.tone).toBe('danger');
  });

  it('never claims progress was lost when it was not', () => {
    const repaired = describeRecovery({
      action: 'REPAIRED_LATEST_FROM_REPLAY',
      previousActiveRevision: 2,
      restoredRevision: 2,
      reasons: [],
    })!;
    expect(repaired.message).not.toMatch(/lost|rolled back/i);
  });
});
