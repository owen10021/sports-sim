import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The Package A world-model v1 fixture is immutable historical evidence. It was generated
 * from the Package A code at commit 078ad505 BEFORE the Package B world-model change and
 * must never be regenerated with newer code. Any edit changes this hash and fails here.
 */
export const LEGACY_V1_FIXTURE_SHA256 =
  'da67913b6d2cbeea39424120129930cbb2fa4e9a673a3df7e45b6e8f51d44683';
export const LEGACY_V1_FIXTURE_BYTES = 13052;

const root = join(__dirname, '..', '..', '..');
const fixturePath = join(
  root,
  'fixtures',
  'legacy',
  'package-a-world-v1-snapshot.json',
);

describe('frozen Package A v1 fixture', () => {
  it('matches its recorded SHA-256 and size', () => {
    const bytes = readFileSync(fixturePath);
    expect(bytes.length).toBe(LEGACY_V1_FIXTURE_BYTES);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      LEGACY_V1_FIXTURE_SHA256,
    );
  });

  it('agrees with the checked-in SHA256SUMS manifest', () => {
    const sums = readFileSync(
      join(root, 'fixtures', 'legacy', 'SHA256SUMS.txt'),
      'utf8',
    );
    expect(sums).toContain(
      `${LEGACY_V1_FIXTURE_SHA256}  package-a-world-v1-snapshot.json`,
    );
  });

  it('records the Package A golden values it was frozen with', () => {
    const fixture = JSON.parse(readFileSync(fixturePath, 'utf8')) as {
      generatedFromCommit: string;
      goldenExpected: { fingerprint: string; eventChainHead: string };
      genesis: { world: Record<string, unknown> };
    };
    expect(fixture.generatedFromCommit).toBe(
      '078ad505f7f31826b8d453121ebe46b3863fc148',
    );
    expect(fixture.goldenExpected.fingerprint).toBe(
      'fd3baa44a20b08e5e6f4948adc6f123da62c7239ad04062f185f8cec96a53bda',
    );
    expect(fixture.goldenExpected.eventChainHead).toBe(
      'd9c18cb91bcfe9f09afe2cbd58f154ceaea9cb65f7c0606c3c5a8e9729ff897a',
    );
    expect('worldModelVersion' in fixture.genesis.world).toBe(false);
  });
});

describe('frozen Package C v3 fixture', () => {
  it('matches its recorded SHA-256 and size and the checked-in manifest', () => {
    const p = join(
      root,
      'fixtures',
      'legacy',
      'package-c-world-v3-snapshot.json',
    );
    const bytes = readFileSync(p);
    expect(bytes.length).toBe(10233474);
    const sha = createHash('sha256').update(bytes).digest('hex');
    expect(sha).toBe(
      '1cd132df373ccabdf5093079fed48d35ed1854807729edf1c505dffcad44aafe',
    );
    const sums = readFileSync(
      join(root, 'fixtures', 'legacy', 'SHA256SUMS.txt'),
      'utf8',
    );
    expect(sums).toContain(`${sha}  package-c-world-v3-snapshot.json`);
  });
});

describe('frozen Package D v4 fixture', () => {
  it('matches its recorded SHA-256 and size and the checked-in manifest', () => {
    const p = join(
      root,
      'fixtures',
      'legacy',
      'package-d-world-v4-snapshot.json',
    );
    const bytes = readFileSync(p);
    expect(bytes.length).toBe(20607643);
    const sha = createHash('sha256').update(bytes).digest('hex');
    expect(sha).toBe(
      '8c7a96f497a097736def54cd9c8de117ce0ebc5571559095e4845f88208809df',
    );
    const sums = readFileSync(
      join(root, 'fixtures', 'legacy', 'SHA256SUMS.txt'),
      'utf8',
    );
    expect(sums).toContain(`${sha}  package-d-world-v4-snapshot.json`);
  });
});

describe('frozen Package E v5 fixture', () => {
  it('matches its recorded bytes, identity, SHA-256 and checked-in manifest', () => {
    const p = join(
      root,
      'fixtures',
      'legacy',
      'package-e-world-v5-snapshot.json',
    );
    const bytes = readFileSync(p);
    expect(bytes.length).toBe(4947994);
    const sha = createHash('sha256').update(bytes).digest('hex');
    expect(sha).toBe(
      '5a66d68905756d7b621b7d164881f4c143b4f6472a0bc6c4033785f982a870b3',
    );
    const fixture = JSON.parse(bytes.toString('utf8')) as {
      generatedFromCommit: string;
      goldenExpected: {
        fingerprint: string;
        eventChainHead: string;
        rngDraws: number;
        revision: number;
        eventCount: number;
      };
      snapshot: {
        worldFingerprint: string;
        chainHead: string;
        revision: number;
        eventCount: number;
        world: { worldModelVersion: number; rng: { draws: number } };
      };
    };
    expect(fixture.generatedFromCommit).toBe(
      '5b6a080560b9165df8b6714257b58d0a1fc3ab84',
    );
    expect(fixture.snapshot.world.worldModelVersion).toBe(5);
    expect(fixture.snapshot.worldFingerprint).toBe(
      '563a593956a1416cb563b84082ce2fb03693ac1a684834c29b16508f3d2bd19a',
    );
    expect(fixture.snapshot.chainHead).toBe(
      'b4cdd56de7f67017051ddda965948d9b40a99baf2665f2e69ebca8735de6e2d7',
    );
    expect(fixture.snapshot.revision).toBe(17);
    expect(fixture.snapshot.eventCount).toBe(344);
    expect(fixture.snapshot.world.rng.draws).toBe(5452);
    expect(fixture.goldenExpected).toEqual({
      fingerprint: fixture.snapshot.worldFingerprint,
      eventChainHead: fixture.snapshot.chainHead,
      rngDraws: 5452,
      revision: 17,
      eventCount: 344,
    });
    const sums = readFileSync(
      join(root, 'fixtures', 'legacy', 'SHA256SUMS.txt'),
      'utf8',
    );
    expect(sums).toContain(`${sha}  package-e-world-v5-snapshot.json`);
  });
});
