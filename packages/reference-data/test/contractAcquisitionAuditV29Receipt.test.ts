import { describe, expect, it } from 'vitest';
import v28 from '../data/2026-preseason/contract-acquisition-audit-v28.json';
import v29 from '../data/2026-preseason/contract-acquisition-audit-v29.json';
import recovery from '../data/2026-preseason/bears-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041165',
  'gsis:00-0041168',
  'gsis:00-0041172',
  'gsis:00-0041173',
  'gsis:00-0041408',
  'gsis:00-0041538',
];

describe('contract acquisition audit V29 receipt', () => {
  it('recovers only the six Bears rookie contracts with frozen pre-cutoff economics', () => {
    expect(v29.version).toBe(29);
    expect(v29.cutoff).toBe(v28.cutoff);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(
      v28.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v29.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(6);
    expect(
      changed.every(
        (row) =>
          expectedIds.includes(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v29.summary).toEqual({
      total: 2927,
      ready: 1595,
      sourceBlocked: 375,
      capabilityBlocked: 957,
    });
    expect(v29.reasonCounts.current_season_economics_missing).toBe(242);
    expect(v29.productionSeedBlocked).toBe(true);
  });

  it('keeps Dillon Thieneman structurally separate from the five UDFA reconstructions', () => {
    const thieneman = recovery.results.find(
      (row) => row.displayName === 'Dillon Thieneman',
    );
    expect(thieneman?.contractKind).toBe('drafted_rookie');
    expect(thieneman?.contractYears).toBe(4);
    expect(thieneman?.totalValue).toBe(19512460);
    expect(thieneman?.signingBonus).toBe(10650880);
    expect(thieneman?.totalGuaranteed).toBe(19512460);
    expect(thieneman?.guaranteedBaseSalary).toBe(4606579);
    expect(thieneman?.seasonEconomics).toEqual([
      {
        season: 2026,
        baseSalary: 885000,
        proratedSigningBonus: 2662720,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 885000,
        capCharge: 3547720,
        cash: 11535880,
      },
      {
        season: 2027,
        baseSalary: 1050000,
        proratedSigningBonus: 2662720,
        rosterBonus: 721930,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 1771930,
        capCharge: 4434650,
        cash: 1771930,
      },
      {
        season: 2028,
        baseSalary: 1165000,
        proratedSigningBonus: 2662720,
        rosterBonus: 1493860,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 2658860,
        capCharge: 5321580,
        cash: 2658860,
      },
      {
        season: 2029,
        baseSalary: 1506579,
        proratedSigningBonus: 2662720,
        rosterBonus: 2039211,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 3545790,
        capCharge: 6208510,
        cash: 3545790,
      },
    ]);
    const udfas = recovery.results.filter(
      (row) => row.displayName !== 'Dillon Thieneman',
    );
    expect(udfas).toHaveLength(5);
    expect(
      udfas.every((row) => row.contractKind === 'undrafted_free_agent'),
    ).toBe(true);
    expect(udfas.every((row) => row.contractYears === 3)).toBe(true);
  });

  it('pins the five Bears UDFA fingerprints', () => {
    const actual = Object.fromEntries(
      recovery.results
        .filter((row) => row.contractKind === 'undrafted_free_agent')
        .map((row) => [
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
      'Coleman Bennett': [3120000, 20000, 145000, 125000],
      'Omari Kelly': [3110000, 10000, 135000, 125000],
      'Miller Moss': [3110000, 10000, 210000, 200000],
      'Mason Murphy': [3120000, 20000, 267500, 247500],
      'Wayne Matthews': [3100000, 0, 0, 0],
    });
  });
});
