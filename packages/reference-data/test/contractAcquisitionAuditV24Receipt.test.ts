import { describe, expect, it } from 'vitest';
import v23 from '../data/2026-preseason/contract-acquisition-audit-v23.json';
import v24 from '../data/2026-preseason/contract-acquisition-audit-v24.json';
import recovery from '../data/2026-preseason/jaguars-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041203',
  'gsis:00-0041204',
  'gsis:00-0041205',
  'gsis:00-0041209',
  'gsis:00-0041210',
  'gsis:00-0041212',
  'gsis:00-0041214',
  'gsis:00-0041216',
  'gsis:00-0041220',
];

describe('contract acquisition audit V24 receipt', () => {
  it('recovers only the nine Jaguars rookie contracts with frozen pre-cutoff economics', () => {
    expect(v24.version).toBe(24);
    expect(v24.cutoff).toBe(v23.cutoff);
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
      v23.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v24.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(9);
    expect(
      changed.every(
        (row) =>
          expectedIds.includes(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v24.summary).toEqual({
      total: 2927,
      ready: 1561,
      sourceBlocked: 409,
      capabilityBlocked: 957,
    });
    expect(v24.reasonCounts.current_season_economics_missing).toBe(276);
    expect(v24.productionSeedBlocked).toBe(true);
  });

  it('pins the nine Jaguars rookie contract fingerprints', () => {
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
      'Joey Aguilar': [3100000, 0, 247500, 247500],
      'T.J. Bollers': [3110000, 10000, 257500, 247500],
      'Brady Boyd': [3110000, 10000, 10000, 0],
      'Quindarius Dunnigan': [3100000, 0, 0, 0],
      'Preston Hodge': [3110000, 10000, 67500, 57500],
      'Devon Marshall': [3110000, 10000, 160000, 150000],
      'Jimto Obidegwu': [3110000, 10000, 210000, 200000],
      'Trebor Pena': [3120000, 20000, 120000, 100000],
      'Michael Wortham': [3110000, 10000, 120000, 110000],
    });
  });
});
