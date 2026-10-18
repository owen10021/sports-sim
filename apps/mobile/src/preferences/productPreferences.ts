import type { FootballWorld } from '@sport-sim/sim-core';
import {
  PACKAGE_F_PLAYABLE_FRANCHISES,
  type PlayableFranchise,
} from '../product/productCareerConfig';

/**
 * Non-authoritative product preferences (Package F).
 *
 * These are presentation choices only. They are never part of FootballWorld, the snapshot
 * hash, replay, or any RNG stream, and nothing in this module may submit a command or
 * write a career. They live in their own table in the product database.
 */

export const GUIDANCE_MODES = ['guided', 'light', 'veteran'] as const;
export type GuidanceMode = (typeof GUIDANCE_MODES)[number];

/** The three presentation modes of one resolved game: Fast Sim, Condensed, Full GameCast. */
export const GAME_CAST_MODES = ['fast_sim', 'condensed', 'full'] as const;
export type GameCastMode = (typeof GAME_CAST_MODES)[number];

export interface ProductPreferencesV1 {
  readonly schemaVersion: 1;
  readonly organizationId: PlayableFranchise['organizationId'];
  readonly gmPersonId: PlayableFranchise['gmPersonId'];
  readonly guidanceMode: GuidanceMode;
  readonly gameCastMode: GameCastMode;
  readonly onboardingComplete: boolean;
  /** null follows the operating-system setting; true/false is an explicit override. */
  readonly reduceMotionOverride: boolean | null;
}

export type ProductPreferencesPatch = Partial<
  Pick<
    ProductPreferencesV1,
    | 'guidanceMode'
    | 'gameCastMode'
    | 'onboardingComplete'
    | 'reduceMotionOverride'
  >
>;

export class ProductPreferencesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductPreferencesError';
  }
}

export interface ProductPreferencesStore {
  /** null when nothing has been stored; throws ProductPreferencesError on a bad row. */
  load(): Promise<ProductPreferencesV1 | null>;
  save(preferences: ProductPreferencesV1): Promise<void>;
}

const KEYS = [
  'schemaVersion',
  'organizationId',
  'gmPersonId',
  'guidanceMode',
  'gameCastMode',
  'onboardingComplete',
  'reduceMotionOverride',
] as const;
const PATCH_KEYS = [
  'guidanceMode',
  'gameCastMode',
  'onboardingComplete',
  'reduceMotionOverride',
] as const;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const findPlayableFranchise = (
  organizationId: string,
  gmPersonId: string,
): PlayableFranchise | undefined =>
  PACKAGE_F_PLAYABLE_FRANCHISES.find(
    (f) => f.organizationId === organizationId && f.gmPersonId === gmPersonId,
  );

export const defaultPreferencesFor = (
  franchise: PlayableFranchise,
): ProductPreferencesV1 => ({
  schemaVersion: 1,
  organizationId: franchise.organizationId,
  gmPersonId: franchise.gmPersonId,
  guidanceMode: 'guided',
  gameCastMode: 'condensed',
  onboardingComplete: false,
  reduceMotionOverride: null,
});

/** Strict: exactly the V1 shape, a real playable franchise/GM pair, known enum values. */
export const parseProductPreferences = (
  value: unknown,
): ProductPreferencesV1 => {
  if (!isRecord(value))
    throw new ProductPreferencesError('Preferences must be an object.');
  const keys = Object.keys(value);
  if (
    keys.length !== KEYS.length ||
    !KEYS.every((k) => Object.prototype.hasOwnProperty.call(value, k))
  )
    throw new ProductPreferencesError('Preferences do not match the V1 shape.');
  if (value.schemaVersion !== 1)
    throw new ProductPreferencesError(
      'Unsupported preferences schema version.',
    );
  const { organizationId, gmPersonId, guidanceMode, gameCastMode } = value;
  if (typeof organizationId !== 'string' || typeof gmPersonId !== 'string')
    throw new ProductPreferencesError('Franchise identity must be text.');
  const franchise = findPlayableFranchise(organizationId, gmPersonId);
  if (franchise === undefined)
    throw new ProductPreferencesError('Not a playable franchise and GM pair.');
  if (!(GUIDANCE_MODES as readonly unknown[]).includes(guidanceMode))
    throw new ProductPreferencesError('Unknown guidance mode.');
  if (!(GAME_CAST_MODES as readonly unknown[]).includes(gameCastMode))
    throw new ProductPreferencesError('Unknown GameCast mode.');
  if (typeof value.onboardingComplete !== 'boolean')
    throw new ProductPreferencesError('onboardingComplete must be a boolean.');
  const motion = value.reduceMotionOverride;
  if (motion !== null && typeof motion !== 'boolean')
    throw new ProductPreferencesError(
      'reduceMotionOverride must be a boolean or null.',
    );
  return {
    schemaVersion: 1,
    organizationId: franchise.organizationId,
    gmPersonId: franchise.gmPersonId,
    guidanceMode: guidanceMode as GuidanceMode,
    gameCastMode: gameCastMode as GameCastMode,
    onboardingComplete: value.onboardingComplete,
    reduceMotionOverride: motion,
  };
};

export class MemoryProductPreferencesStore implements ProductPreferencesStore {
  #value: ProductPreferencesV1 | null = null;
  async load(): Promise<ProductPreferencesV1 | null> {
    return this.#value;
  }
  async save(preferences: ProductPreferencesV1): Promise<void> {
    this.#value = parseProductPreferences(preferences);
  }
}

/** What the service needs to know about the career, and nothing more. */
export interface SetupCareer {
  readonly status: 'closed' | 'empty' | 'ready' | 'degraded' | 'failed';
  readonly world: FootballWorld | null;
}

export class ProductPreferencesService {
  #current: ProductPreferencesV1 | null = null;
  constructor(private readonly store: ProductPreferencesStore) {}

  get current(): ProductPreferencesV1 | null {
    return this.#current;
  }

  async load(): Promise<ProductPreferencesV1 | null> {
    this.#current = await this.store.load();
    return this.#current;
  }

  /** Allowed only before a career exists; the franchise is then fixed for the career. */
  async selectFranchise(
    franchise: PlayableFranchise,
    career: SetupCareer,
  ): Promise<ProductPreferencesV1> {
    if (
      findPlayableFranchise(franchise.organizationId, franchise.gmPersonId) ===
      undefined
    )
      throw new ProductPreferencesError('Not a playable franchise.');
    if (career.status !== 'empty')
      throw new ProductPreferencesError(
        'The franchise cannot be changed once a career exists.',
      );
    const base = this.#current ?? defaultPreferencesFor(franchise);
    const next: ProductPreferencesV1 = {
      ...base,
      organizationId: franchise.organizationId,
      gmPersonId: franchise.gmPersonId,
    };
    await this.store.save(next);
    this.#current = next;
    return next;
  }

  async update(patch: ProductPreferencesPatch): Promise<ProductPreferencesV1> {
    if (this.#current === null)
      throw new ProductPreferencesError('Choose a franchise first.');
    const extra = Object.keys(patch).filter(
      (k) => !(PATCH_KEYS as readonly string[]).includes(k),
    );
    if (extra.length > 0)
      throw new ProductPreferencesError(
        `These settings cannot be changed here: ${extra.join(', ')}.`,
      );
    const next = parseProductPreferences({ ...this.#current, ...patch });
    await this.store.save(next);
    this.#current = next;
    return next;
  }
}

export type SetupState =
  | { readonly phase: 'loading' }
  | { readonly phase: 'franchise_required' }
  | {
      readonly phase: 'career_required';
      readonly preferences: ProductPreferencesV1;
    }
  | { readonly phase: 'ready'; readonly preferences: ProductPreferencesV1 }
  | { readonly phase: 'repair'; readonly reason: string };

const repair = (reason: string): SetupState => ({ phase: 'repair', reason });

/**
 * Fail closed. The stored franchise must match an active general_manager role in the loaded
 * world; otherwise the product shows setup repair. It never picks another organization.
 */
export const evaluateSetup = (input: {
  readonly preferences: ProductPreferencesV1 | null;
  readonly storedError: string | null;
  readonly career: SetupCareer | null;
}): SetupState => {
  const { preferences, storedError, career } = input;
  if (career === null || career.status === 'closed')
    return { phase: 'loading' };
  if (storedError !== null)
    return repair('Saved product settings could not be read.');
  if (career.status === 'degraded' || career.status === 'failed')
    return repair('The saved career could not be opened safely.');
  if (career.status === 'empty')
    return preferences === null
      ? { phase: 'franchise_required' }
      : { phase: 'career_required', preferences };
  if (preferences === null || career.world === null)
    return repair(
      'A career exists but no franchise selection was saved for it.',
    );
  const { world } = career;
  const holdsGmRole = world.people.roleEpisodes.some(
    (e) =>
      e.role === 'general_manager' &&
      e.personId === preferences.gmPersonId &&
      e.organizationId === preferences.organizationId &&
      e.startDate <= world.simDate &&
      (e.endDate === null || world.simDate <= e.endDate),
  );
  return holdsGmRole
    ? { phase: 'ready', preferences }
    : repair('The saved franchise does not match the career.');
};
