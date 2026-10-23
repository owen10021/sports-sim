import { describe, expect, it } from 'vitest';
import v39 from '../data/2026-preseason/contract-acquisition-audit-v39.json';
import v40 from '../data/2026-preseason/contract-acquisition-audit-v40.json';
import recovery from '../data/2026-preseason/bengals-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0041240', 'gsis:00-0041244', 'gsis:00-0041248'];

describe('contract acquisition audit V40 receipt', () => {
  it('recovers only the three Bengals rookies with agreeing frozen evidence', () => {
    expect(v40.version).toBe(40);
    expect(v40.cutoff).toBe(v39.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v39.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v40.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(3);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v40.summary).toEqual({
      total: 2927,
      ready: 1629,
      sourceBlocked: 341,
      capabilityBlocked: 957,
    });
    expect(v40.reasonCounts.current_season_economics_missing).toBe(208);
    expect(v40.productionSeedBlocked).toBe(true);
  });

  it('pins the three Bengals UDFA fingerprints', () => {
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
      'Liam Brown': [3105000, 5000, 5000, 0],
      'Jamal Haynes': [3101000, 1000, 1000, 0],
      'Noah Thomas': [3110000, 10000, 10000, 0],
    });
  });
});
