import { describe, expect, it } from 'vitest';
import {
  PACKAGE_E_DOMAIN_STATE_KEYS,
  InvalidWorldModelError,
  UnsupportedWorldModelVersionError,
  createWorld,
  fingerprintLegacyPackageDWorld,
  fingerprintLegacyPackageEWorld,
  fingerprintWorld,
  isLegacyPackageDWorld,
  isLegacyPackageEWorld,
  migrateLegacyPackageDWorld,
  migrateLegacyPackageDWorldToModel5,
  migrateLegacyPackageEWorld,
  requireCurrentWorld,
  worldModelProblems,
  type FootballWorld,
  type LegacyPackageDWorld,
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
const asModel4 = (w: FootballWorld): LegacyPackageDWorld => {
  const copy = clone(w);
  copy.worldModelVersion = 4;
  delete copy.football;
  return copy as LegacyPackageDWorld;
};

describe('legacy Package E world model (v5)', () => {
  it('retains exactly the six Package E football collections', () => {
    expect(PACKAGE_E_DOMAIN_STATE_KEYS.football).toEqual(E_COLLECTIONS);
    const legacy = migrateLegacyPackageDWorldToModel5(asModel4(build()));
    expect(legacy.worldModelVersion).toBe(5);
    expect(Object.keys(legacy.football)).toEqual(E_COLLECTIONS);
    expect(legacy.football).toEqual({
      fixtures: [],
      designations: [],
      gamePlans: [],
      games: [],
      plays: [],
      causalLinks: [],
    });
  });

  it('recognizes genuine model 5 as legacy E with frozen v5 fingerprint semantics', () => {
    const model4 = asModel4(build());
    const legacy = migrateLegacyPackageDWorldToModel5(model4);
    expect(isLegacyPackageDWorld(model4)).toBe(true);
    expect(isLegacyPackageEWorld(legacy)).toBe(true);
    expect(fingerprintLegacyPackageDWorld(model4)).not.toBe(
      fingerprintLegacyPackageEWorld(legacy),
    );
    expect(fingerprintLegacyPackageEWorld(legacy)).toBe(
      fingerprintLegacyPackageEWorld(legacy),
    );
  });

  it('chains model 4 through exact model 5 before current model 6', () => {
    const model4 = asModel4(build());
    const model5 = migrateLegacyPackageDWorldToModel5(model4);
    const direct = migrateLegacyPackageDWorld(model4);
    const chained = migrateLegacyPackageEWorld(model5);
    expect(direct).toEqual(chained);
    expect(direct.worldModelVersion).toBe(6);
    expect(direct.football.gameSessions).toEqual([]);
    expect(direct.football.gameInterventions).toEqual([]);
  });

  it('treats model 5 as legacy at the load boundary rather than current', () => {
    const legacy = migrateLegacyPackageDWorldToModel5(asModel4(build()));
    expect(worldModelProblems(legacy).length).toBeGreaterThan(0);
    const current = requireCurrentWorld(legacy);
    expect(current.worldModelVersion).toBe(6);
    expect(fingerprintWorld(current)).not.toBe(
      fingerprintLegacyPackageEWorld(legacy),
    );
  });

  it('fails closed on malformed model 5 and future model 7', () => {
    const malformed = clone(
      migrateLegacyPackageDWorldToModel5(asModel4(build())),
    ) as LegacyPackageEWorld & { football: Record<string, unknown> };
    (malformed.football as Record<string, unknown>).gameSessions = [];
    expect(isLegacyPackageEWorld(malformed)).toBe(false);
    expect(() => requireCurrentWorld(malformed)).toThrow(
      InvalidWorldModelError,
    );

    const future = clone(build());
    future.worldModelVersion = 7;
    expect(() => requireCurrentWorld(future)).toThrow(
      UnsupportedWorldModelVersionError,
    );
  });
});
