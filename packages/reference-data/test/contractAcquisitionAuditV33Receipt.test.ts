import { describe, expect, it } from 'vitest';
import v32 from '../data/2026-preseason/contract-acquisition-audit-v32.json';
import v33 from '../data/2026-preseason/contract-acquisition-audit-v33.json';
import recovery from '../data/2026-preseason/bills-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041221',
  'gsis:00-0041223',
  'gsis:00-0041268',
  'gsis:00-0041275',
];
const unrecoveredId = 'gsis:00-0041548';

describe('contract acquisition audit V33 receipt', () => {
  it('recovers only the four Bills rookies with agreeing frozen evidence', () => {
    expect(v33.version).toBe(33);
    expect(v33.cutoff).toBe(v32.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v32.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v33.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(4);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(
      v33.results.find((r) => r.referencePlayerId === unrecoveredId),
    ).toEqual(before.get(unrecoveredId));
    expect(v33.summary).toEqual({
      total: 2927,
      ready: 1612,
      sourceBlocked: 358,
      capabilityBlocked: 957,
    });
    expect(v33.reasonCounts.current_season_economics_missing).toBe(225);
    expect(v33.productionSeedBlocked).toBe(true);
  });

  it('pins the four Bills UDFA fingerprints', () => {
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
      'Jackson Acker': [3117000, 17000, 17000, 0],
      'Theron Gaines': [3120000, 20000, 20000, 0],
      'Cade Denhoff': [3120000, 20000, 20000, 0],
      'Kani Walker': [3110000, 10000, 10000, 0],
    });
  });
});
