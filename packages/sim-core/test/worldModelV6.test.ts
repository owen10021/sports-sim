import { describe, expect, it } from 'vitest';
import {
  DOMAIN_STATE_KEYS,
  PACKAGE_C_DOMAIN_STATE_KEYS,
  PACKAGE_D_DOMAIN_STATE_KEYS,
  PACKAGE_E_DOMAIN_STATE_KEYS,
  PACKAGE_G_DOMAIN_STATE_KEYS,
  WORLD_MODEL_VERSION,
  InvalidWorldModelError,
  UnsupportedWorldModelVersionError,
  createWorld,
  fingerprintLegacyPackageEWorld,
  fingerprintWorld,
  isLegacyPackageEWorld,
  migrateLegacyPackageEWorld,
  requireCurrentWorld,
  worldModelProblems,
  type FootballWorld,
  type LegacyPackageEWorld,
} from '../src/index';
import { fixedIdSource, makeRuleset, makeSeed } from './helpers';

const build = (): FootballWorld => {
  const ruleset = makeRuleset();
  return createWorld(makeSeed(ruleset), ruleset, fixedIdSource());
};
const clone = (v: unknown): any => JSON.parse(JSON.stringify(v));
const E_COLLECTIONS = [
  'fixtures',
  'designations',
  'gamePlans',
  'games',
  'plays',
  'causalLinks',
] as const;
const G_COLLECTIONS = [
  ...E_COLLECTIONS,
  'gameSessions',
  'gameInterventions',
] as const;
const asModel5 = (w: FootballWorld): LegacyPackageEWorld => {
  const copy = clone(w);
  copy.worldModelVersion = 5;
  delete copy.football.gameSessions;
  delete copy.football.gameInterventions;
  return copy as LegacyPackageEWorld;
};

describe('current world model (v6)', () => {
  it('declares model 6 and appends exactly the two Package G football collections', () => {
    const w = build();
    expect(WORLD_MODEL_VERSION).toBe(6);
    expect(w.worldModelVersion).toBe(6);
    expect(PACKAGE_E_DOMAIN_STATE_KEYS.football).toEqual(E_COLLECTIONS);
    expect(PACKAGE_G_DOMAIN_STATE_KEYS.football).toEqual(G_COLLECTIONS);
    expect(Object.keys(DOMAIN_STATE_KEYS)).toEqual([
      ...Object.keys(PACKAGE_C_DOMAIN_STATE_KEYS),
      ...Object.keys(PACKAGE_D_DOMAIN_STATE_KEYS),
      ...Object.keys(PACKAGE_G_DOMAIN_STATE_KEYS),
    ]);
    expect(DOMAIN_STATE_KEYS.football).toEqual(G_COLLECTIONS);
  });

  it('creates empty deeply frozen live-game collections and fingerprints with v6 semantics', () => {
    const a = build();
    const b = build();
    expect(a.football.gameSessions).toEqual([]);
    expect(a.football.gameInterventions).toEqual([]);
    expect(Object.isFrozen(a.football.gameSessions)).toBe(true);
    expect(Object.isFrozen(a.football.gameInterventions)).toBe(true);
    expect(worldModelProblems(a)).toEqual([]);
    expect(fingerprintWorld(a)).toBe(fingerprintWorld(b));
    expect(fingerprintLegacyPackageEWorld(asModel5(a))).not.toBe(
      fingerprintWorld(a),
    );
  });

  it('accepts optional sourced contract cap adjustments in current worlds', () => {
    const world = clone(build());
    world.contracts.capAdjustments = [];

    expect(worldModelProblems(world)).toEqual([]);
    expect(() => requireCurrentWorld(world)).not.toThrow();
  });

  it('recognizes model 5 only as legacy Package E and migrates by adding empty live-game state', () => {
    const legacy = asModel5(build());
    expect(isLegacyPackageEWorld(legacy)).toBe(true);
    expect(worldModelProblems(legacy).length).toBeGreaterThan(0);
    const migrated = migrateLegacyPackageEWorld(legacy);
    expect(migrated.worldModelVersion).toBe(6);
    expect(migrated.football.gameSessions).toEqual([]);
    expect(migrated.football.gameInterventions).toEqual([]);
    const projected = clone(migrated);
    delete projected.football.gameSessions;
    delete projected.football.gameInterventions;
    projected.worldModelVersion = 5;
    expect(projected).toEqual(clone(legacy));
    expect(migrated.rng).toEqual(legacy.rng);
    expect(migrated.revision).toBe(legacy.revision);
    expect(migrated.nextIds).toEqual(legacy.nextIds);
  });

  it('requires both new collections and fails closed on future model 7', () => {
    const missingSessions = clone(build());
    delete missingSessions.football.gameSessions;
    expect(worldModelProblems(missingSessions)).toContain(
      'football: missing "gameSessions"',
    );
    expect(() => requireCurrentWorld(missingSessions)).toThrow(
      InvalidWorldModelError,
    );

    const missingInterventions = clone(build());
    delete missingInterventions.football.gameInterventions;
    expect(worldModelProblems(missingInterventions)).toContain(
      'football: missing "gameInterventions"',
    );

    const future = clone(build());
    future.worldModelVersion = 7;
    expect(() => requireCurrentWorld(future)).toThrow(
      UnsupportedWorldModelVersionError,
    );
  });
});
