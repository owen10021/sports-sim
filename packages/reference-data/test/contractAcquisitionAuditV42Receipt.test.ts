import { describe, expect, it } from 'vitest';
import v41 from '../data/2026-preseason/contract-acquisition-audit-v41.json';
import v42 from '../data/2026-preseason/contract-acquisition-audit-v42.json';
import recovery from '../data/2026-preseason/texans-drafted-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0041532';
const conflictingIds = [
  'gsis:00-0041440',
  'gsis:00-0041449',
  'gsis:00-0041467',
];

describe('contract acquisition audit V42 receipt', () => {
  it('recovers only Keylan Rutledge from agreeing exact drafted-rookie schedules', () => {
    expect(v42.version).toBe(42);
    expect(v42.cutoff).toBe(v41.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId)).toEqual([
      recoveredId,
    ]);
    const before = new Map(v41.results.map((r) => [r.referencePlayerId, r]));
    expect(before.get(recoveredId)?.status).toBe('source_blocked');
    expect(before.get(recoveredId)?.reasons.map((x) => x.code)).toEqual([
      'current_season_economics_missing',
    ]);
    const changed = v42.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    for (const id of conflictingIds)
      expect(v42.results.find((r) => r.referencePlayerId === id)).toEqual(
        before.get(id),
      );
    expect(v42.summary).toEqual({
      total: 2927,
      ready: 1634,
      sourceBlocked: 336,
      capabilityBlocked: 957,
    });
    expect(v42.reasonCounts.current_season_economics_missing).toBe(203);
    expect(v42.productionSeedBlocked).toBe(true);
  });

  it('pins Rutledge four-year drafted economics including guaranteed roster bonuses', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        contractKind: 'drafted_rookie',
        contractYears: 4,
        totalValue: 19276448,
        totalGuaranteed: 19276448,
        signingBonus: 10479236,
        guaranteedBaseSalary: 4826606,
        seasonEconomics: [
          expect.objectContaining({
            season: 2026,
            baseSalary: 885000,
            proratedSigningBonus: 2619809,
            rosterBonus: 0,
            guaranteedSalary: 885000,
            capCharge: 3504809,
            cash: 11364236,
          }),
          expect.objectContaining({
            season: 2027,
            baseSalary: 1050000,
            proratedSigningBonus: 2619809,
            rosterBonus: 711202,
            guaranteedSalary: 1761202,
            capCharge: 4381011,
            cash: 1761202,
          }),
          expect.objectContaining({
            season: 2028,
            baseSalary: 1165000,
            proratedSigningBonus: 2619809,
            rosterBonus: 1472404,
            guaranteedSalary: 2637404,
            capCharge: 5257213,
            cash: 2637404,
          }),
          expect.objectContaining({
            season: 2029,
            baseSalary: 1726606,
            proratedSigningBonus: 2619809,
            rosterBonus: 1787000,
            guaranteedSalary: 3513606,
            capCharge: 6133415,
            cash: 3513606,
          }),
        ],
      }),
    ]);
  });
});
