import { describe, expect, it } from 'vitest';
import v55 from '../data/2026-preseason/contract-acquisition-audit-v55.json';
import v56 from '../data/2026-preseason/contract-acquisition-audit-v56.json';
import recovery from '../data/2026-preseason/bills-veteran-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0040086';

describe('contract acquisition audit V56 Buffalo veteran economics recovery', () => {
  it('advances only Mac Dalena from a pure missing-economics blocker', () => {
    const before = new Map(
      v55.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v56.version).toBe(56);
    expect(v56.cutoff).toBe(v55.cutoff);
    const changed = v56.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v56.summary).toEqual({
      total: 2927,
      ready: 2732,
      sourceBlocked: 195,
      capabilityBlocked: 0,
    });
    expect(v56.reasonCounts.current_season_economics_missing).toBe(195);
  });

  it('pins Dalena to the sourced one-year Buffalo Madden-style contract', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Mac Dalena',
        clubId: 'BUF',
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
