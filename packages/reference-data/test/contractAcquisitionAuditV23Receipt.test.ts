import { describe, expect, it } from 'vitest';
import v22 from '../data/2026-preseason/contract-acquisition-audit-v22.json';
import v23 from '../data/2026-preseason/contract-acquisition-audit-v23.json';
import recovery from '../data/2026-preseason/colts-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0040787',
  'gsis:00-0040790',
  'gsis:00-0041225',
  'gsis:00-0041229',
  'gsis:00-0041230',
  'gsis:00-0041232',
  'gsis:00-0041233',
  'gsis:00-0041486',
  'gsis:00-0041513',
];

describe('contract acquisition audit V23 receipt', () => {
  it('recovers only the nine Colts rookie contracts with frozen pre-cutoff economics', () => {
    expect(v23.version).toBe(23);
    expect(v23.cutoff).toBe(v22.cutoff);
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
      v22.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }

    const changed = v23.results.filter(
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

    expect(v23.summary).toEqual({
      total: 2927,
      ready: 1552,
      sourceBlocked: 418,
      capabilityBlocked: 957,
    });
    expect(v23.reasonCounts.current_season_economics_missing).toBe(285);
    expect(v23.productionSeedBlocked).toBe(true);
  });

  it('pins the nine Colts rookie contract fingerprints', () => {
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
      'Devin Veresuk': [3110000, 10000, 185000, 175000],
      'Rob Carter': [3100000, 0, 0, 0],
      'Cameron Ball': [3125000, 25000, 272500, 247500],
      'E.J. Horton': [3100000, 0, 0, 0],
      'Mitchell Melton': [3120000, 20000, 130000, 110000],
      'Nolan Rucci': [3120000, 20000, 210000, 190000],
      'Raylen Sharpe': [3110000, 10000, 10000, 0],
      'Anderson Castle': [3100000, 0, 0, 0],
      'Josh Kreutz': [3100000, 0, 0, 0],
    });
  });
});
