import { describe, expect, it } from 'vitest';
import v15 from '../data/2026-preseason/contract-acquisition-audit-v15.json';
import v16 from '../data/2026-preseason/contract-acquisition-audit-v16.json';
import recovery from '../data/2026-preseason/titans-udfa-contract-recovery-v1.json';

describe('contract acquisition audit V16 receipt', () => {
  it('recovers only four Titans rookie contracts from pre-cutoff guarantee evidence', () => {
    expect(v16.version).toBe(16);
    expect(v16.cutoff).toBe(v15.cutoff);
    expect(recovery.results).toHaveLength(4);

    const ids = new Set(recovery.results.map((row) => row.referencePlayerId));
    expect([...ids].sort()).toEqual([
      'gsis:00-0040912',
      'gsis:00-0040913',
      'gsis:00-0040914',
      'gsis:00-0040921',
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
      v15.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = v16.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );

    expect(changed).toHaveLength(4);
    expect(
      changed.every(
        (row) =>
          ids.has(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);

    expect(v16.summary).toEqual({
      total: 2927,
      ready: 1484,
      sourceBlocked: 486,
      capabilityBlocked: 957,
    });
    expect(v16.reasonCounts.current_season_economics_missing).toBe(353);
    expect(v16.reasonCounts.guarantee_allocation_unresolved).toBe(5);
    expect(v16.productionSeedBlocked).toBe(true);
  });

  it('pins contemporaneous guarantee splits and immutable signed-contract fingerprints', () => {
    const byName = new Map(
      recovery.results.map((row) => [row.displayName, row]),
    );
    expect(byName.get('Hank Beatty')).toMatchObject({
      totalValue: 3125000,
      signingBonus: 25000,
      aggregateGuarantee: 272500,
      guaranteedBaseSalary: 247500,
    });
    expect(byName.get('Sean Brown')).toMatchObject({
      totalValue: 3120000,
      signingBonus: 20000,
      aggregateGuarantee: 120000,
      guaranteedBaseSalary: 100000,
    });
    expect(byName.get('Bishop Fitzgerald')).toMatchObject({
      totalValue: 3120000,
      signingBonus: 20000,
      aggregateGuarantee: 267500,
      guaranteedBaseSalary: 247500,
    });
    expect(byName.get('Aamil Wagner')).toMatchObject({
      totalValue: 3120000,
      signingBonus: 20000,
      aggregateGuarantee: 267500,
      guaranteedBaseSalary: 247500,
    });
  });
});
