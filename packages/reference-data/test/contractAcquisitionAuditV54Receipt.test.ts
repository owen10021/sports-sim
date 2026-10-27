import { describe, expect, it } from 'vitest';
import v53 from '../data/2026-preseason/contract-acquisition-audit-v53.json';
import v54 from '../data/2026-preseason/contract-acquisition-audit-v54.json';
import recovery from '../data/2026-preseason/buccaneers-sfa-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0040349';

describe('contract acquisition audit V54 SFA economics recovery', () => {
  it('advances only Marshall Foerner from a pure missing-economics blocker', () => {
    const before = new Map(
      v53.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v54.version).toBe(54);
    expect(v54.cutoff).toBe(v53.cutoff);
    const changed = v54.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v54.summary).toEqual({
      total: 2927,
      ready: 2730,
      sourceBlocked: 197,
      capabilityBlocked: 0,
    });
    expect(v54.reasonCounts.current_season_economics_missing).toBe(197);
  });

  it('pins Foerner to the sourced two-year Tampa Bay Madden-style contract', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Marshall Foerner',
        clubId: 'TB',
        contractYears: 2,
        totalValue: 1935000,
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
          expect.objectContaining({
            season: 2027,
            baseSalary: 1050000,
            guaranteedSalary: 0,
            capCharge: 1050000,
            cash: 1050000,
          }),
        ],
      }),
    ]);
  });
});
