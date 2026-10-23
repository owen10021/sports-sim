import { describe, expect, it } from 'vitest';
import v29 from '../data/2026-preseason/contract-acquisition-audit-v29.json';
import v30 from '../data/2026-preseason/contract-acquisition-audit-v30.json';
import recovery from '../data/2026-preseason/browns-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041279',
  'gsis:00-0041282',
  'gsis:00-0041284',
  'gsis:00-0041285',
  'gsis:00-0041286',
  'gsis:00-0041287',
  'gsis:00-0041288',
];

describe('contract acquisition audit V30 receipt', () => {
  it('recovers only the seven evidence-clean Browns UDFAs', () => {
    expect(v30.version).toBe(30);
    expect(v30.cutoff).toBe(v29.cutoff);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(
      v29.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    for (const id of ['gsis:00-0041547', 'gsis:00-0039567']) {
      expect(v30.results.find((row) => row.referencePlayerId === id)).toEqual(
        before.get(id),
      );
    }
    const changed = v30.results.filter(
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
    expect(v30.summary).toEqual({
      total: 2927,
      ready: 1602,
      sourceBlocked: 368,
      capabilityBlocked: 957,
    });
    expect(v30.reasonCounts.current_season_economics_missing).toBe(235);
    expect(v30.productionSeedBlocked).toBe(true);
  });

  it('pins the seven Browns UDFA fingerprints', () => {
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
      'Logan Fano': [3135000, 35000, 310000, 275000],
      'Izavion Miller': [3105000, 5000, 55000, 50000],
      'Wes Pahl': [3105000, 5000, 55000, 50000],
      'Khordae Sydnor': [3127500, 27500, 275000, 247500],
      'Zion Washington': [3105000, 5000, 5000, 0],
      'Kole Wilson': [3105000, 5000, 55000, 50000],
      'Tyreak Sapp': [3125000, 25000, 60000, 35000],
    });
  });
});
