import { describe, expect, it } from 'vitest';
import v51 from '../data/2026-preseason/contract-acquisition-audit-v51.json';
import v52 from '../data/2026-preseason/contract-acquisition-audit-v52.json';
import recovery from '../data/2026-preseason/buccaneers-veteran-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0038748';

describe('contract acquisition audit V52 veteran economics recovery', () => {
  it('advances only B.T. Potter from a pure missing-economics blocker', () => {
    const before = new Map(
      v51.results.map((row) => [row.referencePlayerId, row]),
    );
    expect(
      before.get(recoveredId)?.reasons.map((reason) => reason.code),
    ).toEqual(['current_season_economics_missing']);
    expect(v52.version).toBe(52);
    expect(v52.cutoff).toBe(v51.cutoff);
    const changed = v52.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: recoveredId, status: 'ready', reasons: [] },
    ]);
    expect(v52.summary).toEqual({
      total: 2927,
      ready: 2728,
      sourceBlocked: 199,
      capabilityBlocked: 0,
    });
    expect(v52.reasonCounts.current_season_economics_missing).toBe(199);
  });

  it('pins Potter to a one-year Tampa Bay Madden-style minimum contract', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'B.T. Potter',
        clubId: 'TB',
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
