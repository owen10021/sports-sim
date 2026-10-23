import { describe, expect, it } from 'vitest';
import v16 from '../data/2026-preseason/contract-acquisition-audit-v16.json';
import v17 from '../data/2026-preseason/contract-acquisition-audit-v17.json';
import recovery from '../data/2026-preseason/chiefs-udfa-contract-recovery-v1.json';

describe('contract acquisition audit V17 receipt', () => {
  it('recovers only fourteen Chiefs rookie contracts from pre-cutoff guarantee evidence', () => {
    expect(v17.version).toBe(17);
    expect(v17.cutoff).toBe(v16.cutoff);
    expect(recovery.results).toHaveLength(14);

    const ids = new Set(recovery.results.map((row) => row.referencePlayerId));
    expect([...ids].sort()).toEqual([
      'gsis:00-0040950',
      'gsis:00-0040951',
      'gsis:00-0040952',
      'gsis:00-0040954',
      'gsis:00-0040956',
      'gsis:00-0040958',
      'gsis:00-0040959',
      'gsis:00-0040961',
      'gsis:00-0040963',
      'gsis:00-0040964',
      'gsis:00-0040966',
      'gsis:00-0040967',
      'gsis:00-0041012',
      'gsis:00-0041020',
    ]);

    for (const row of recovery.results) {
      expect(row.signingBonus + row.guaranteedBaseSalary).toBe(
        row.aggregateGuarantee,
      );
      expect(row.seasonEconomics).toHaveLength(3);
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
      v16.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of ids) {
      const prior = before.get(id);
      expect(prior?.status).toBe('source_blocked');
      expect(prior?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }

    const changed = v17.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );

    expect(changed).toHaveLength(14);
    expect(
      changed.every(
        (row) =>
          ids.has(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);

    expect(v17.summary).toEqual({
      total: 2927,
      ready: 1498,
      sourceBlocked: 472,
      capabilityBlocked: 957,
    });
    expect(v17.reasonCounts.current_season_economics_missing).toBe(339);
    expect(v17.reasonCounts.guarantee_allocation_unresolved).toBe(5);
    expect(v17.productionSeedBlocked).toBe(true);
  });

  it('pins the fourteen contemporaneous Chiefs guarantee splits', () => {
    const actual = Object.fromEntries(
      recovery.results.map((row) => [
        row.displayName,
        [
          row.totalValue,
          row.signingBonus,
          row.aggregateGuarantee,
          row.guaranteedBaseSalary,
        ],
      ]),
    );

    expect(actual).toEqual({
      'Vincent Anthony': [3120000, 20000, 267500, 247500],
      'Wesley Bissainthe': [3110000, 10000, 160000, 150000],
      'Cole Brevard': [3110000, 10000, 60000, 50000],
      'Omari Evans': [3105000, 5000, 85000, 80000],
      'Amari McNeill': [3100000, 0, 0, 0],
      'Pete Nygra': [3120000, 20000, 267500, 247500],
      'Jaydn Ott': [3100000, 0, 75000, 75000],
      "D'Arco Perkins-McAllister": [3100000, 0, 175000, 175000],
      'DeShon Singleton': [3120000, 20000, 267500, 247500],
      'E.J. Smith': [3100000, 0, 100000, 100000],
      'Zelmar Vedder': [3110000, 10000, 185000, 175000],
      'Jacob De Jesus': [3100000, 0, 0, 0],
      'Anthony Dunn': [3100000, 0, 15000, 15000],
      'Xavier Loyd': [3100000, 0, 0, 0],
    });
  });
});
