import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  canonicalString,
  fingerprintLegacyPackageEWorld,
  isLegacyPackageEWorld,
  migrateLegacyPackageEWorld,
  requireCurrentWorld,
  verifySnapshot,
  type CareerSnapshot,
  type LegacyPackageEWorld,
} from '../src/index';

const FIXTURE_SHA256 =
  '5a66d68905756d7b621b7d164881f4c143b4f6472a0bc6c4033785f982a870b3';
const FIXTURE_BYTES = 4947994;
const ACCEPTED_E_FINGERPRINT =
  '563a593956a1416cb563b84082ce2fb03693ac1a684834c29b16508f3d2bd19a';
const ACCEPTED_E_CHAIN_HEAD =
  'b4cdd56de7f67017051ddda965948d9b40a99baf2665f2e69ebca8735de6e2d7';
interface EFixture {
  readonly generatedFromCommit: string;
  readonly goldenExpected: {
    readonly fingerprint: string;
    readonly eventChainHead: string;
    readonly rngDraws: number;
    readonly revision: number;
    readonly eventCount: number;
  };
  readonly snapshot: CareerSnapshot;
}
const root = join(__dirname, '..', '..', '..');
const fixturePath = join(
  root,
  'fixtures',
  'legacy',
  'package-e-world-v5-snapshot.json',
);
const bytes = readFileSync(fixturePath);
const fixture = JSON.parse(bytes.toString('utf8')) as EFixture;
const modelFive = fixture.snapshot.world as LegacyPackageEWorld;

describe('frozen Package E v5 snapshot', () => {
  it('is immutable accepted evidence with model-5 fingerprint semantics', () => {
    expect(bytes.length).toBe(FIXTURE_BYTES);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      FIXTURE_SHA256,
    );
    expect(fixture.generatedFromCommit).toBe(
      '5b6a080560b9165df8b6714257b58d0a1fc3ab84',
    );
    expect(fixture.goldenExpected.fingerprint).toBe(ACCEPTED_E_FINGERPRINT);
    expect(fixture.goldenExpected.eventChainHead).toBe(ACCEPTED_E_CHAIN_HEAD);
    expect(isLegacyPackageEWorld(modelFive)).toBe(true);
    expect(fingerprintLegacyPackageEWorld(modelFive)).toBe(
      ACCEPTED_E_FINGERPRINT,
    );
    expect(verifySnapshot(fixture.snapshot)).toEqual({ ok: true });
  });

  it('migrates model 5 to model 6 without changing accepted Package E meaning', () => {
    const before = modelFive;
    const migrated = migrateLegacyPackageEWorld(before);
    expect(migrated.worldModelVersion).toBe(6);
    expect(migrated.football.gameSessions).toEqual([]);
    expect(migrated.football.gameInterventions).toEqual([]);
    expect(migrated.worldId).toBe(before.worldId);
    expect(migrated.simDate).toBe(before.simDate);
    expect(migrated.revision).toBe(before.revision);
    expect(migrated.rng).toEqual(before.rng);
    expect(migrated.nextIds).toEqual(before.nextIds);
    expect(migrated.football.fixtures).toEqual(before.football.fixtures);
    expect(migrated.football.designations).toEqual(
      before.football.designations,
    );
    expect(migrated.football.gamePlans).toEqual(before.football.gamePlans);
    expect(migrated.football.games).toEqual(before.football.games);
    expect(migrated.football.plays).toEqual(before.football.plays);
    expect(migrated.football.causalLinks).toEqual(before.football.causalLinks);
    const projected = JSON.parse(canonicalString(migrated));
    delete projected.football.gameSessions;
    delete projected.football.gameInterventions;
    projected.worldModelVersion = 5;
    expect(projected).toEqual(JSON.parse(canonicalString(before)));
  });

  it('requireCurrentWorld performs the same deterministic RNG-free migration', () => {
    const a = requireCurrentWorld(modelFive);
    const b = migrateLegacyPackageEWorld(modelFive);
    expect(a).toEqual(b);
    expect(a.rng.draws).toBe(5452);
    expect(a.revision).toBe(17);
    expect(a.nextIds.event).toBe(345);
  });
});
