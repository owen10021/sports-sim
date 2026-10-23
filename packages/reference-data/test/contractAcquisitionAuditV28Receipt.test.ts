import { describe, expect, it } from 'vitest';
import v27 from '../data/2026-preseason/contract-acquisition-audit-v27.json';
import v28 from '../data/2026-preseason/contract-acquisition-audit-v28.json';
import recovery from '../data/2026-preseason/dolphins-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041137',
  'gsis:00-0041155',
  'gsis:00-0041158',
  'gsis:00-0041159',
  'gsis:00-0041160',
  'gsis:00-0041162',
  'gsis:00-0041531',
];

describe('contract acquisition audit V28 receipt', () => {
  it('recovers only the seven Dolphins rookie contracts with frozen pre-cutoff economics', () => {
    expect(v28.version).toBe(28);
    expect(v28.cutoff).toBe(v27.cutoff);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(
      v27.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v28.results.filter(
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
    expect(v28.summary).toEqual({
      total: 2927,
      ready: 1589,
      sourceBlocked: 381,
      capabilityBlocked: 957,
    });
    expect(v28.reasonCounts.current_season_economics_missing).toBe(248);
    expect(v28.productionSeedBlocked).toBe(true);
  });

  it('keeps Max Llewellyn structurally separate from the six UDFA reconstructions', () => {
    const max = recovery.results.find(
      (row) => row.displayName === 'Max Llewellyn',
    );
    expect(max?.contractKind).toBe('drafted_rookie');
    expect(max?.contractYears).toBe(4);
    expect(max?.totalValue).toBe(4513556);
    expect(max?.signingBonus).toBe(133556);
    expect(max?.totalGuaranteed).toBe(133556);
    expect(max?.seasonEconomics).toEqual([
      {
        season: 2026,
        baseSalary: 885000,
        proratedSigningBonus: 33389,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 918389,
        cash: 1018556,
      },
      {
        season: 2027,
        baseSalary: 1050000,
        proratedSigningBonus: 33389,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 1083389,
        cash: 1050000,
      },
      {
        season: 2028,
        baseSalary: 1165000,
        proratedSigningBonus: 33389,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 1198389,
        cash: 1165000,
      },
      {
        season: 2029,
        baseSalary: 1280000,
        proratedSigningBonus: 33389,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 1313389,
        cash: 1280000,
      },
    ]);
    const udfas = recovery.results.filter(
      (row) => row.displayName !== 'Max Llewellyn',
    );
    expect(udfas).toHaveLength(6);
    expect(
      udfas.every((row) => row.contractKind === 'undrafted_free_agent'),
    ).toBe(true);
    expect(udfas.every((row) => row.contractYears === 3)).toBe(true);
  });
});
