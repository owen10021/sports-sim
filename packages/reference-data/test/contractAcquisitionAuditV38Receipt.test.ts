import { describe, expect, it } from 'vitest';
import v37 from '../data/2026-preseason/contract-acquisition-audit-v37.json';
import v38 from '../data/2026-preseason/contract-acquisition-audit-v38.json';
import recovery from '../data/2026-preseason/cowboys-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0040935', 'gsis:00-0041437'];
const unrecoveredIds = ['gsis:00-0040939', 'gsis:00-0041537'];

describe('contract acquisition audit V38 receipt', () => {
  it('recovers only the two Cowboys rookies with agreeing frozen evidence', () => {
    expect(v38.version).toBe(38);
    expect(v38.cutoff).toBe(v37.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v37.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v38.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(2);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    for (const id of unrecoveredIds)
      expect(v38.results.find((r) => r.referencePlayerId === id)).toEqual(
        before.get(id),
      );
    expect(v38.summary).toEqual({
      total: 2927,
      ready: 1624,
      sourceBlocked: 346,
      capabilityBlocked: 957,
    });
    expect(v38.reasonCounts.current_season_economics_missing).toBe(213);
    expect(v38.productionSeedBlocked).toBe(true);
  });

  it('pins the two Cowboys UDFA fingerprints', () => {
    const actual = Object.fromEntries(
      recovery.results.map((r) => [
        r.displayName,
        [
          r.totalValue,
          r.signingBonus,
          r.totalGuaranteed,
          r.guaranteedBaseSalary,
        ],
      ]),
    );
    expect(actual).toEqual({
      'Langston Patterson': [3105000, 5000, 50000, 45000],
      'D.J. Wingfield': [3100000, 0, 0, 0],
    });
  });
});
