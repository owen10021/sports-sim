import { describe, expect, it } from 'vitest';
import v50 from '../data/2026-preseason/contract-acquisition-audit-v50.json';
import v51 from '../data/2026-preseason/contract-acquisition-audit-v51.json';
import recovery from '../data/2026-preseason/broncos-veteran-contract-recovery-v2.json';

const recoveredId = 'gsis:00-0036221';

describe('contract acquisition audit V51 veteran economics recovery', () => {
  it('advances only Brandon Jones from a pure missing-economics blocker', () => {
    const before = new Map(
      v50.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v51.version).toBe(51);
    expect(v51.cutoff).toBe(v50.cutoff);
    const changed = v51.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v51.summary).toEqual({
      total: 2927,
      ready: 2727,
      sourceBlocked: 200,
      capabilityBlocked: 0,
    });
    expect(v51.reasonCounts.current_season_economics_missing).toBe(200);
  });

  it('pins Jones to his sourced Denver Madden-style contract economics', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Brandon Jones',
        clubId: 'DEN',
        contractYears: 3,
        totalValue: 20000000,
        totalGuaranteed: 11000000,
        signingBonus: 5500000,
        seasonEconomics: [
          expect.objectContaining({
            season: 2026,
            baseSalary: 6990000,
            guaranteedSalary: 0,
            capCharge: 9243334,
            cash: 7500000,
          }),
        ],
      }),
    ]);
  });
});
