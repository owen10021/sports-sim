import { describe, expect, it } from 'vitest';
import v49 from '../data/2026-preseason/contract-acquisition-audit-v49.json';
import v50 from '../data/2026-preseason/contract-acquisition-audit-v50.json';
import recovery from '../data/2026-preseason/jaguars-veteran-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0035633';

describe('contract acquisition audit V50 veteran economics recovery', () => {
  it('advances only Corey Ballentine from a pure missing-economics blocker', () => {
    const before = new Map(
      v49.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v50.version).toBe(50);
    expect(v50.cutoff).toBe(v49.cutoff);
    const changed = v50.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v50.summary).toEqual({
      total: 2927,
      ready: 2726,
      sourceBlocked: 201,
      capabilityBlocked: 0,
    });
    expect(v50.reasonCounts.current_season_economics_missing).toBe(201);
  });

  it('pins Ballentine to a one-year Madden-style veteran contract', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Corey Ballentine',
        clubId: 'JAX',
        contractYears: 1,
        totalValue: 1300000,
        totalGuaranteed: 0,
        signingBonus: 0,
        seasonEconomics: [
          expect.objectContaining({
            season: 2026,
            baseSalary: 1300000,
            guaranteedSalary: 0,
            capCharge: 1075000,
            cash: 1300000,
          }),
        ],
      }),
    ]);
  });
});
