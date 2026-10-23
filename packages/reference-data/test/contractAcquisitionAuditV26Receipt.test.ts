import { describe, expect, it } from 'vitest';
import v25 from '../data/2026-preseason/contract-acquisition-audit-v25.json';
import v26 from '../data/2026-preseason/contract-acquisition-audit-v26.json';
import recovery from '../data/2026-preseason/patriots-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041317',
  'gsis:00-0041318',
  'gsis:00-0041319',
  'gsis:00-0041322',
  'gsis:00-0041325',
  'gsis:00-0041405',
  'gsis:00-0041412',
];

describe('contract acquisition audit V26 receipt', () => {
  it('recovers only the seven Patriots UDFA rookie contracts with frozen economics', () => {
    expect(v26.version).toBe(26);
    expect(v26.cutoff).toBe(v25.cutoff);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    for (const row of recovery.results) {
      expect(row.signingBonus + row.guaranteedBaseSalary).toBe(
        row.totalGuaranteed,
      );
      expect(row.seasonEconomics.map((season) => season.season)).toEqual([
        2026, 2027, 2028,
      ]);
      expect(row.seasonEconomics.map((season) => season.baseSalary)).toEqual([
        885000, 1050000, 1165000,
      ]);
      expect(
        row.seasonEconomics.map((season) => season.guaranteedSalary),
      ).toEqual([row.guaranteedBaseSalary, 0, 0]);
    }
    const before = new Map(
      v25.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const jamMillerId = 'gsis:00-0041129';
    expect(
      v26.results.find((row) => row.referencePlayerId === jamMillerId),
    ).toEqual(before.get(jamMillerId));
    const changed = v26.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(7);
    expect(
      changed.every(
        (row) =>
          expectedIds.includes(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v26.summary).toEqual({
      total: 2927,
      ready: 1575,
      sourceBlocked: 395,
      capabilityBlocked: 957,
    });
    expect(v26.reasonCounts.current_season_economics_missing).toBe(262);
    expect(v26.productionSeedBlocked).toBe(true);
  });

  it('pins the seven Patriots UDFA contract fingerprints', () => {
    const actual = Object.fromEntries(
      recovery.results.map((row) => [
        row.displayName,
        [
          row.totalValue,
          row.signingBonus,
          row.totalGuaranteed,
          row.guaranteedBaseSalary,
        ],
      ]),
    );
    expect(actual).toEqual({
      'Nick DeGennaro': [3110000, 10000, 35000, 25000],
      'Kyle Dixon': [3117500, 17500, 252500, 235000],
      'Cameron Dorner': [3110000, 10000, 40000, 30000],
      'Jimmy Kibble': [3100000, 0, 0, 0],
      'Jacob Rizy': [3110000, 10000, 85000, 75000],
      'Peter Manuma': [3100000, 0, 0, 0],
      'Xavier Holmes': [3100000, 0, 0, 0],
    });
  });
});
