import { describe, expect, it } from 'vitest';
import { recoverSpotracUdfaEconomics } from '../src/index';

const summary = (
  overrides: Partial<Parameters<typeof recoverSpotracUdfaEconomics>[0]> = {},
) => ({
  team: 'Titans',
  signedSeason: 2026,
  years: 3,
  totalValue: 3_130_000,
  signingBonus: 30_000,
  practicalGuarantee: 277_500,
  ...overrides,
});

describe('Spotrac 2026 UDFA economics recovery', () => {
  it('recovers the CBA-floor schedule when total value leaves no room for another cash component', () => {
    expect(recoverSpotracUdfaEconomics(summary())).toEqual({
      status: 'recovered',
      transform: '2026_udfa_cba_floor_plus_even_signing_proration',
      aggregateGuarantee: 277_500,
      guaranteedBaseUnallocated: 247_500,
      guaranteeAllocation: 'base_allocation_unknown',
      seasonEconomics: [
        {
          season: 2026,
          team: 'Titans',
          baseSalary: 885_000,
          proratedBonus: 10_000,
          optionBonus: 0,
          rosterBonus: 0,
          guaranteedSalary: null,
          capNumber: 895_000,
          cashPaid: 915_000,
          workoutBonus: 0,
          perGameRosterBonus: 0,
          otherBonus: 0,
        },
        {
          season: 2027,
          team: 'Titans',
          baseSalary: 1_050_000,
          proratedBonus: 10_000,
          optionBonus: 0,
          rosterBonus: 0,
          guaranteedSalary: null,
          capNumber: 1_060_000,
          cashPaid: 1_050_000,
          workoutBonus: 0,
          perGameRosterBonus: 0,
          otherBonus: 0,
        },
        {
          season: 2028,
          team: 'Titans',
          baseSalary: 1_165_000,
          proratedBonus: 10_000,
          optionBonus: 0,
          rosterBonus: 0,
          guaranteedSalary: null,
          capNumber: 1_175_000,
          cashPaid: 1_165_000,
          workoutBonus: 0,
          perGameRosterBonus: 0,
          otherBonus: 0,
        },
      ],
    });
  });

  it('marks guarantee allocation resolved when the signing bonus is the entire guarantee', () => {
    const result = recoverSpotracUdfaEconomics(
      summary({
        totalValue: 3_115_000,
        signingBonus: 15_000,
        practicalGuarantee: 15_000,
      }),
    );
    expect(result).toMatchObject({
      status: 'recovered',
      aggregateGuarantee: 15_000,
      guaranteedBaseUnallocated: 0,
      guaranteeAllocation: 'signing_only',
    });
    if (result.status === 'recovered') {
      expect(result.seasonEconomics.map((row) => row.guaranteedSalary)).toEqual(
        [0, 0, 0],
      );
    }
  });

  it.each([
    ['wrong_contract_shape', { years: 4 }],
    ['value_does_not_force_cba_floor', { totalValue: 3_140_000 }],
    [
      'signing_bonus_proration_ambiguous',
      { totalValue: 3_120_000, signingBonus: 20_000 },
    ],
    ['signing_bonus_missing', { totalValue: 3_100_000, signingBonus: null }],
    ['practical_guarantee_missing', { practicalGuarantee: null }],
    ['guarantee_below_signing_bonus', { practicalGuarantee: 10_000 }],
  ] as const)('fails closed with %s', (reason, overrides) => {
    expect(recoverSpotracUdfaEconomics(summary(overrides))).toEqual({
      status: 'rejected',
      reason,
    });
  });

  it('is deterministic and does not mutate its source row', () => {
    const source = summary();
    const before = structuredClone(source);
    const a = recoverSpotracUdfaEconomics(source);
    const b = recoverSpotracUdfaEconomics(structuredClone(source));
    expect(source).toEqual(before);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
