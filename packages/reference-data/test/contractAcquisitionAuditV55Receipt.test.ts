import { describe, expect, it } from 'vitest';
import v54 from '../data/2026-preseason/contract-acquisition-audit-v54.json';
import v55 from '../data/2026-preseason/contract-acquisition-audit-v55.json';
import recovery from '../data/2026-preseason/seahawks-future-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0040055';

describe('contract acquisition audit V55 Seattle future-contract economics recovery', () => {
  it('advances only Jalan Gaines from a pure missing-economics blocker', () => {
    const before = new Map(
      v54.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v55.version).toBe(55);
    expect(v55.cutoff).toBe(v54.cutoff);
    const changed = v55.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v55.summary).toEqual({
      total: 2927,
      ready: 2731,
      sourceBlocked: 196,
      capabilityBlocked: 0,
    });
    expect(v55.reasonCounts.current_season_economics_missing).toBe(196);
  });

  it('pins Gaines to the sourced one-year Seattle Madden-style contract', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Jalan Gaines',
        clubId: 'SEA',
        contractYears: 1,
        totalValue: 885000,
        totalGuaranteed: 0,
        signingBonus: 0,
        seasonEconomics: [
          expect.objectContaining({
            season: 2026,
            baseSalary: 885000,
            guaranteedSalary: 0,
            capCharge: 885000,
            cash: 885000,
          }),
        ],
      }),
    ]);
  });
});
