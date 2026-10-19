import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { canonicalString } from '../src/canonical';
import { PACKAGE_F_EXPECTED } from '../src/packageFGoldenExpected';
import { diffPackageF, runPackageFScenario } from '../src/packageFScenarioRun';

vi.setConfig({ testTimeout: 60_000 });

const HASH = /^[0-9a-f]{64}$/;

describe('Package F deterministic product scenario', () => {
  it('matches the frozen Package F fixture and recorded expectation', () => {
    const fixture = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '..',
          '..',
          '..',
          'fixtures',
          'golden',
          'package-f-golden-v1.json',
        ),
        'utf8',
      ),
    ) as unknown;
    expect(fixture).toEqual(JSON.parse(JSON.stringify(PACKAGE_F_EXPECTED)));
    expect(diffPackageF(runPackageFScenario(), PACKAGE_F_EXPECTED)).toEqual([]);
  });

  it('repeats byte-identically and keeps all product projections presentation-pure', () => {
    const a = runPackageFScenario();
    const b = runPackageFScenario();

    expect(canonicalString(a)).toBe(canonicalString(b));
    expect(a.readModelHash).toMatch(HASH);
    Object.values(a.readModelHashes).forEach((hash) =>
      expect(hash).toMatch(HASH),
    );
    expect(a.evidence.pregameReadsPreservedFingerprint).toBe(true);
    expect(a.evidence.postgameReadsPreservedFingerprint).toBe(true);
  });

  it('keeps Fast Sim, condensed GameCast and full GameCast on one authoritative game identity', () => {
    const result = runPackageFScenario();

    expect(result.presentation.gameId).toBe(result.authoritative.game.id);
    expect(result.presentation.fast.homeScore).toBe(
      result.authoritative.game.homeScore,
    );
    expect(result.presentation.fast.awayScore).toBe(
      result.authoritative.game.awayScore,
    );
    expect(result.presentation.fast.playCount).toBe(
      result.authoritative.game.playCount,
    );
    expect(result.presentation.full.playCount).toBe(
      result.authoritative.game.playCount,
    );
    expect(result.presentation.condensed.playCount).toBeGreaterThan(0);
    expect(result.presentation.condensed.playCount).toBeLessThanOrEqual(
      result.presentation.full.playCount,
    );
    expect(result.presentation.condensed.orderedSubsetOfFull).toBe(true);
    expect(result.presentation.full.playIdsHash).toMatch(HASH);
    expect(result.presentation.condensed.playIdsHash).toMatch(HASH);
  });

  it('exercises the representative Package F product-safe projection path', () => {
    const result = runPackageFScenario();
    expect(result.evidence.commandCenterRead).toBe(true);
    expect(result.evidence.rosterRead).toBe(true);
    expect(result.evidence.playerProfileRead).toBe(true);
    expect(result.evidence.frontOfficeRead).toBe(true);
    expect(result.evidence.warRoomRead).toBe(true);
    expect(result.evidence.gameDayRead).toBe(true);
    expect(result.evidence.postgameRead).toBe(true);
    expect(result.evidence.selectedPlayerId).toBeTruthy();
    expect(result.evidence.gameDayCanResolve).toBe(true);
  });
});
