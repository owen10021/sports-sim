import { describe, expect, it } from 'vitest';
import v52 from '../data/2026-preseason/contract-acquisition-audit-v52.json';
import v53 from '../data/2026-preseason/contract-acquisition-audit-v53.json';
import recovery from '../data/2026-preseason/browns-veteran-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0039567';

describe('contract acquisition audit V53 veteran economics recovery', () => {
  it('advances only Nik Constantinou from a pure missing-economics blocker', () => {
    const before = new Map(
      v52.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v53.version).toBe(53);
    expect(v53.cutoff).toBe(v52.cutoff);
    const changed = v53.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v53.summary).toEqual({
      total: 2927,
      ready: 2729,
      sourceBlocked: 198,
      capabilityBlocked: 0,
    });
    expect(v53.reasonCounts.current_season_economics_missing).toBe(198);
  });

  it('pins Constantinou to the sourced one-year Cleveland Madden-style contract', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Nik Constantinou',
        clubId: 'CLE',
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
