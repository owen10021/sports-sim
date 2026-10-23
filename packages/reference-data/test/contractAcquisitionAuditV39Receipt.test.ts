import { describe, expect, it } from 'vitest';
import v38 from '../data/2026-preseason/contract-acquisition-audit-v38.json';
import v39 from '../data/2026-preseason/contract-acquisition-audit-v39.json';
import recovery from '../data/2026-preseason/steelers-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0041259', 'gsis:00-0041263'];
const unrecoveredIds = ['gsis:00-0041430', 'gsis:00-0041488'];

describe('contract acquisition audit V39 receipt', () => {
  it('recovers only the two Steelers rookies with agreeing frozen evidence', () => {
    expect(v39.version).toBe(39);
    expect(v39.cutoff).toBe(v38.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v38.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v39.results.filter(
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
      expect(v39.results.find((r) => r.referencePlayerId === id)).toEqual(
        before.get(id),
      );
    expect(v39.summary).toEqual({
      total: 2927,
      ready: 1626,
      sourceBlocked: 344,
      capabilityBlocked: 957,
    });
    expect(v39.reasonCounts.current_season_economics_missing).toBe(211);
    expect(v39.productionSeedBlocked).toBe(true);
  });

  it('pins the two Steelers UDFA fingerprints', () => {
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
      'Devan Boykin': [3125000, 25000, 25000, 0],
      'Lake McRee': [3125000, 25000, 25000, 0],
    });
  });
});
