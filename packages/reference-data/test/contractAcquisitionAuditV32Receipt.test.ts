import { describe, expect, it } from 'vitest';
import v31 from '../data/2026-preseason/contract-acquisition-audit-v31.json';
import v32 from '../data/2026-preseason/contract-acquisition-audit-v32.json';
import recovery from '../data/2026-preseason/buccaneers-contract-recovery-v1.json';

const recoveredId = 'gsis:00-0041257';
const conflictingIds = [
  'gsis:00-0041254',
  'gsis:00-0041338',
  'gsis:00-0041339',
  'gsis:00-0041433',
  'gsis:00-0041434',
  'gsis:00-0041435',
];

describe('contract acquisition audit V32 receipt', () => {
  it('recovers only Eric Rivers and keeps contradictory Buccaneers rows blocked', () => {
    expect(v32.version).toBe(32);
    expect(v32.cutoff).toBe(v31.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId)).toEqual([
      recoveredId,
    ]);

    const before = new Map(v31.results.map((r) => [r.referencePlayerId, r]));
    expect(before.get(recoveredId)?.status).toBe('source_blocked');
    expect(before.get(recoveredId)?.reasons.map((x) => x.code)).toEqual([
      'current_season_economics_missing',
    ]);

    const changed = v32.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(1);
    expect(changed[0]).toEqual({
      referencePlayerId: recoveredId,
      status: 'ready',
      reasons: [],
    });

    for (const id of conflictingIds) {
      expect(v32.results.find((r) => r.referencePlayerId === id)).toEqual(
        before.get(id),
      );
    }

    expect(v32.summary).toEqual({
      total: 2927,
      ready: 1608,
      sourceBlocked: 362,
      capabilityBlocked: 957,
    });
    expect(v32.reasonCounts.current_season_economics_missing).toBe(229);
    expect(v32.productionSeedBlocked).toBe(true);
  });

  it('pins the sole agreeing Buccaneers UDFA fingerprint', () => {
    expect(recovery.results).toEqual([
      expect.objectContaining({
        referencePlayerId: recoveredId,
        displayName: 'Eric Rivers',
        totalValue: 3125000,
        signingBonus: 25000,
        totalGuaranteed: 250000,
        guaranteedBaseSalary: 225000,
      }),
    ]);
  });
});
