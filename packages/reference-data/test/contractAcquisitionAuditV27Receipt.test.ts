import { describe, expect, it } from 'vitest';
import v26 from '../data/2026-preseason/contract-acquisition-audit-v26.json';
import v27 from '../data/2026-preseason/contract-acquisition-audit-v27.json';
import recovery from '../data/2026-preseason/saints-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041114',
  'gsis:00-0041326',
  'gsis:00-0041327',
  'gsis:00-0041329',
  'gsis:00-0041330',
  'gsis:00-0041335',
  'gsis:00-0041451',
];

describe('contract acquisition audit V27 receipt', () => {
  it('recovers only the seven Saints rookie contracts with frozen pre-cutoff economics', () => {
    expect(v27.version).toBe(27);
    expect(v27.cutoff).toBe(v26.cutoff);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(
      v26.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v27.results.filter(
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
    expect(v27.summary).toEqual({
      total: 2927,
      ready: 1582,
      sourceBlocked: 388,
      capabilityBlocked: 957,
    });
    expect(v27.reasonCounts.current_season_economics_missing).toBe(255);
    expect(v27.productionSeedBlocked).toBe(true);
  });

  it('keeps T.J. Hall structurally separate from the six UDFA reconstructions', () => {
    const hall = recovery.results.find(
      (row) => row.displayName === 'T.J. Hall',
    );
    expect(hall?.contractKind).toBe('drafted_rookie');
    expect(hall?.contractYears).toBe(4);
    expect(hall?.totalValue).toBe(4557188);
    expect(hall?.signingBonus).toBe(177188);
    expect(hall?.totalGuaranteed).toBe(177188);
    expect(hall?.seasonEconomics).toEqual([
      {
        season: 2026,
        baseSalary: 885000,
        proratedSigningBonus: 44297,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 929297,
        cash: 1062188,
      },
      {
        season: 2027,
        baseSalary: 1050000,
        proratedSigningBonus: 44297,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 1094297,
        cash: 1050000,
      },
      {
        season: 2028,
        baseSalary: 1165000,
        proratedSigningBonus: 44297,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 1209297,
        cash: 1165000,
      },
      {
        season: 2029,
        baseSalary: 1280000,
        proratedSigningBonus: 44297,
        rosterBonus: 0,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
        optionBonus: 0,
        guaranteedSalary: 0,
        capCharge: 1324297,
        cash: 1280000,
      },
    ]);
    const udfas = recovery.results.filter(
      (row) => row.displayName !== 'T.J. Hall',
    );
    expect(udfas).toHaveLength(6);
    expect(
      udfas.every((row) => row.contractKind === 'undrafted_free_agent'),
    ).toBe(true);
    expect(udfas.every((row) => row.contractYears === 3)).toBe(true);
  });
});
