import { describe, expect, it } from 'vitest';
import v24 from '../data/2026-preseason/contract-acquisition-audit-v24.json';
import v25 from '../data/2026-preseason/contract-acquisition-audit-v25.json';
import recovery from '../data/2026-preseason/jets-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041200',
  'gsis:00-0041237',
  'gsis:00-0041238',
  'gsis:00-0041267',
  'gsis:00-0041410',
  'gsis:00-0041507',
  'gsis:00-0041515',
];

describe('contract acquisition audit V25 receipt', () => {
  it('recovers only the seven Jets rookie contracts with non-conflicting frozen economics', () => {
    expect(v25.version).toBe(25);
    expect(v25.cutoff).toBe(v24.cutoff);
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
      v24.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    for (const id of ['gsis:00-0041201', 'gsis:00-0041202']) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(v25.results.find((row) => row.referencePlayerId === id)).toEqual(
        before.get(id),
      );
    }
    const changed = v25.results.filter(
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
    expect(v25.summary).toEqual({
      total: 2927,
      ready: 1568,
      sourceBlocked: 402,
      capabilityBlocked: 957,
    });
    expect(v25.reasonCounts.current_season_economics_missing).toBe(269);
    expect(v25.productionSeedBlocked).toBe(true);
  });

  it('pins the seven non-conflicting Jets rookie contract fingerprints', () => {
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
      'Sam Scott': [3105000, 5000, 5000, 0],
      'Chase Curtis': [3105000, 5000, 5000, 0],
      'Xavier Hill': [3105000, 5000, 5000, 0],
      'Malik McClain': [3105000, 5000, 18750, 13750],
      'Jaden Keller': [3100000, 0, 0, 0],
      'Courtland Ford': [3100000, 0, 0, 0],
      'Chase Wilson': [3100000, 0, 0, 0],
    });
  });
});
