import { describe, expect, it } from 'vitest';
import v30 from '../data/2026-preseason/contract-acquisition-audit-v30.json';
import v31 from '../data/2026-preseason/contract-acquisition-audit-v31.json';
import recovery from '../data/2026-preseason/ravens-contract-recovery-v1.json';
const expectedIds = [
  'gsis:00-0040979',
  'gsis:00-0040982',
  'gsis:00-0040987',
  'gsis:00-0040991',
  'gsis:00-0040992',
];
describe('contract acquisition audit V31 receipt', () => {
  it('recovers only the five Ravens rookie contracts with frozen pre-cutoff economics', () => {
    expect(v31.version).toBe(31);
    expect(v31.cutoff).toBe(v30.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v30.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v31.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(5);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v31.summary).toEqual({
      total: 2927,
      ready: 1607,
      sourceBlocked: 363,
      capabilityBlocked: 957,
    });
    expect(v31.reasonCounts.current_season_economics_missing).toBe(230);
    expect(v31.productionSeedBlocked).toBe(true);
  });
  it('pins the five Ravens UDFA fingerprints', () => {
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
      'Nick Dawkins': [3110000, 10000, 10000, 0],
      'Aaron Graves': [3135000, 35000, 60000, 25000],
      'Diego Pounds': [3125000, 25000, 40000, 15000],
      'Elijah Tau-Tolliver': [3110000, 10000, 10000, 0],
      'Silas Walters': [3125000, 25000, 50000, 25000],
    });
  });
});
