import { describe, expect, it } from 'vitest';
import v48 from '../data/2026-preseason/contract-acquisition-audit-v48.json';
import v49 from '../data/2026-preseason/contract-acquisition-audit-v49.json';
import recovery from '../data/2026-preseason/broncos-veteran-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0035248';

describe('contract acquisition audit V49 veteran economics recovery', () => {
  it('advances only Zach Allen from a pure missing-economics blocker', () => {
    const before = new Map(
      v48.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v49.version).toBe(49);
    expect(v49.cutoff).toBe(v48.cutoff);
    const changed = v49.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v49.summary).toEqual({
      total: 2927,
      ready: 2725,
      sourceBlocked: 202,
      capabilityBlocked: 0,
    });
    expect(v49.reasonCounts.current_season_economics_missing).toBe(202);
  });

  it('pins Allen economics while keeping NFL bookkeeping as input data', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Zach Allen',
        clubId: 'DEN',
        contractYears: 4,
        totalValue: 102000000,
        totalGuaranteed: 44250000,
        signingBonus: 24000000,
        seasonEconomics: expect.arrayContaining([
          expect.objectContaining({
            season: 2026,
            baseSalary: 6785000,
            proratedSigningBonus: 11375000,
            rosterBonus: 2705000,
            guaranteedSalary: 7550000,
            capCharge: 20865000,
            cash: 17250000,
          }),
        ]),
      }),
    ]);
  });
});
