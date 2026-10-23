import { describe, expect, it } from 'vitest';
import v33 from '../data/2026-preseason/contract-acquisition-audit-v33.json';
import v34 from '../data/2026-preseason/contract-acquisition-audit-v34.json';
import recovery from '../data/2026-preseason/falcons-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0041195', 'gsis:00-0041266', 'gsis:00-0041409'];

describe('contract acquisition audit V34 receipt', () => {
  it('recovers only the three Falcons rookies with agreeing frozen evidence', () => {
    expect(v34.version).toBe(34);
    expect(v34.cutoff).toBe(v33.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v33.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v34.results.filter(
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
    expect(v34.summary).toEqual({
      total: 2927,
      ready: 1615,
      sourceBlocked: 355,
      capabilityBlocked: 957,
    });
    expect(v34.reasonCounts.current_season_economics_missing).toBe(222);
    expect(v34.productionSeedBlocked).toBe(true);
  });

  it('pins the three Falcons UDFA fingerprints', () => {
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
      'Jack Velling': [3110000, 10000, 10000, 0],
      'Keelan Marion': [3105000, 5000, 5000, 0],
      'Daveren Rayner': [3100000, 0, 0, 0],
    });
  });
});
