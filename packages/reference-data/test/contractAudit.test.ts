import { describe, expect, it } from 'vitest';
import {
  PRESEASON_REFERENCE_CUTOFF,
  auditContractRepresentability,
  auditReferenceContracts,
  type AuditableReferenceContractV1,
  type ReferenceContractStructuralTerm,
} from '../src/index';
import {
  SYNTHETIC_PACKAGE_C_RULESET,
  requireTransactionRules,
  type TransactionRulesV1,
} from '@sport-sim/sim-core';

const fact = <T>(value: T) => ({
  value,
  effectiveAt: PRESEASON_REFERENCE_CUTOFF,
  sourceIds: ['contract-source'],
});

const baseContract = (
  overrides: Partial<AuditableReferenceContractV1> = {},
): AuditableReferenceContractV1 => ({
  referenceContractId: 'contract-1',
  playerId: 'player-1',
  clubId: 'club-1',
  startSeason: fact(2026),
  endSeason: fact(2027),
  baseSalaryBySeason: fact([
    { season: 2026, amount: 100_000 },
    { season: 2027, amount: 120_000 },
  ]),
  signingBonus: fact(0),
  guaranteedAmount: fact(0),
  auditDetails: {
    rosterBonusBySeason: fact([
      { season: 2026, amount: 5_000 },
      { season: 2027, amount: 10_000 },
    ]),
    guaranteedBaseBySeason: fact([
      { season: 2026, amount: 0 },
      { season: 2027, amount: 0 },
    ]),
    aggregateGuaranteeScope: 'total_guaranteed_cash',
    structuralTerms: [],
    completeness: 'complete_public_economic_terms',
  },
  ...overrides,
});

const rules = (): TransactionRulesV1 =>
  requireTransactionRules(SYNTHETIC_PACKAGE_C_RULESET);

const productionRules = (): TransactionRulesV1 => {
  const tx = rules();
  return {
    ...tx,
    contracts: {
      ...tx.contracts,
      capAccounting: {
        version: 'nfl_2026_signing_bonus_v1',
        postJune1DesignationLimit: 2,
      },
    },
  };
};

const term = (
  kind: ReferenceContractStructuralTerm['kind'],
  season = 2027,
): ReferenceContractStructuralTerm => ({
  kind,
  season,
  sourceIds: ['contract-source'],
});

describe('contract representability audit', () => {
  it('marks ordinary contiguous salary and non-guaranteed roster-bonus terms exact', () => {
    const result = auditContractRepresentability(baseContract(), rules());

    expect(result.status).toBe('exact');
    expect(result.reasons).toEqual([]);
    expect(result.transforms).toEqual([]);
    expect(result.simTerms).toEqual({
      startSeason: 2026,
      signingBonus: 0,
      years: [
        {
          season: 2026,
          baseSalary: 100_000,
          rosterBonus: 5_000,
          guaranteedBase: 0,
        },
        {
          season: 2027,
          baseSalary: 120_000,
          rosterBonus: 10_000,
          guaranteedBase: 0,
        },
      ],
    });
  });

  it('marks a one-year signing bonus exact because there is no future bonus proration to accelerate', () => {
    const contract = baseContract({
      endSeason: fact(2026),
      baseSalaryBySeason: fact([{ season: 2026, amount: 100_000 }]),
      signingBonus: fact(40_000),
      guaranteedAmount: fact(40_000),
      auditDetails: {
        rosterBonusBySeason: fact([{ season: 2026, amount: 5_000 }]),
        guaranteedBaseBySeason: fact([{ season: 2026, amount: 0 }]),
        aggregateGuaranteeScope: 'total_guaranteed_cash',
        structuralTerms: [],
        completeness: 'complete_public_economic_terms',
      },
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('exact');
    expect(result.simTerms?.signingBonus).toBe(40_000);
  });

  it('refuses a multi-year signing bonus because the current domain has no NFL bonus-acceleration timing', () => {
    const contract = baseContract({
      signingBonus: fact(40_000),
      guaranteedAmount: fact(40_000),
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'signing_bonus_acceleration_timing_unsupported',
    );
    expect(result.simTerms).toBeUndefined();
  });

  it('allows multi-year signing-bonus proration under the explicit production acceleration policy', () => {
    const contract = baseContract({
      signingBonus: fact(40_000),
      guaranteedAmount: fact(40_000),
    });

    const result = auditContractRepresentability(contract, productionRules());
    expect(result.reasons.map((reason) => reason.code)).not.toContain(
      'signing_bonus_acceleration_timing_unsupported',
    );
    expect(result.status).not.toBe('not_representable');
    expect(result.simTerms?.signingBonus).toBe(40_000);
  });

  it('documents a sourced historical paid-bonus proration schedule without re-paying sunk bonus cash', () => {
    const contract = baseContract({
      startSeason: fact(2024),
      endSeason: fact(2027),
      baseSalaryBySeason: fact([
        { season: 2024, amount: 100_000 },
        { season: 2025, amount: 105_000 },
        { season: 2026, amount: 110_000 },
        { season: 2027, amount: 120_000 },
      ]),
      signingBonus: fact(40_000),
      guaranteedAmount: fact(40_000),
      auditDetails: {
        ...baseContract().auditDetails,
        rosterBonusBySeason: fact([
          { season: 2024, amount: 0 },
          { season: 2025, amount: 0 },
          { season: 2026, amount: 0 },
          { season: 2027, amount: 0 },
        ]),
        guaranteedBaseBySeason: fact([
          { season: 2024, amount: 0 },
          { season: 2025, amount: 0 },
          { season: 2026, amount: 0 },
          { season: 2027, amount: 0 },
        ]),
        prepaidBonusProrationBySeason: fact([
          { season: 2026, amount: 12_000 },
          { season: 2027, amount: 8_000 },
        ]),
      },
    });

    const result = auditContractRepresentability(contract, productionRules());
    expect(result.status).toBe('documented_transform');
    expect(result.reasons).toEqual([]);
    expect(result.transforms).toContainEqual({
      code: 'historical_paid_bonus_proration_to_prepaid_schedule',
      detail:
        'sourced current/future bonus proration is already paid cash and is carried only as remaining cap/dead-cap proration',
      preserves: ['cash', 'cap', 'release', 'trade'],
      sourceIds: ['contract-source'],
    });
    expect(result.simTerms).toEqual({
      startSeason: 2024,
      signingBonus: 0,
      prepaidBonusProrationBySeason: [
        { season: 2026, amount: 12_000 },
        { season: 2027, amount: 8_000 },
      ],
      years: [
        {
          season: 2024,
          baseSalary: 100_000,
          rosterBonus: 0,
          guaranteedBase: 0,
        },
        {
          season: 2025,
          baseSalary: 105_000,
          rosterBonus: 0,
          guaranteedBase: 0,
        },
        {
          season: 2026,
          baseSalary: 110_000,
          rosterBonus: 0,
          guaranteedBase: 0,
        },
        {
          season: 2027,
          baseSalary: 120_000,
          rosterBonus: 0,
          guaranteedBase: 0,
        },
      ],
    });
  });

  it('fails closed when historical paid-bonus proration does not cover every current/future contract season exactly once', () => {
    const contract = baseContract({
      signingBonus: fact(40_000),
      guaranteedAmount: fact(40_000),
      auditDetails: {
        ...baseContract().auditDetails,
        prepaidBonusProrationBySeason: fact([{ season: 2026, amount: 20_000 }]),
      },
    });
    const duplicate = baseContract({
      signingBonus: fact(40_000),
      guaranteedAmount: fact(40_000),
      auditDetails: {
        ...baseContract().auditDetails,
        prepaidBonusProrationBySeason: fact([
          { season: 2026, amount: 20_000 },
          { season: 2026, amount: 20_000 },
          { season: 2027, amount: 0 },
        ]),
      },
    });

    const incomplete = auditContractRepresentability(
      contract,
      productionRules(),
    );
    expect(incomplete.status).toBe('not_representable');
    expect(incomplete.reasons.map((reason) => reason.code)).toContain(
      'prepaid_bonus_proration_schedule_incomplete',
    );

    const duplicateResult = auditContractRepresentability(
      duplicate,
      productionRules(),
    );
    expect(duplicateResult.status).toBe('not_representable');
    expect(duplicateResult.reasons.map((reason) => reason.code)).toContain(
      'prepaid_bonus_proration_schedule_duplicate_season',
    );
  });

  it('does not let a prepaid-proration transform hide an unsupported structural term', () => {
    const contract = baseContract({
      signingBonus: fact(40_000),
      guaranteedAmount: fact(40_000),
      auditDetails: {
        ...baseContract().auditDetails,
        prepaidBonusProrationBySeason: fact([
          { season: 2026, amount: 20_000 },
          { season: 2027, amount: 20_000 },
        ]),
        structuralTerms: [term('workout_bonus')],
      },
    });

    const result = auditContractRepresentability(contract, productionRules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'workout_bonus_unsupported',
    );
  });

  it('refuses future guaranteed base when the current domain cannot accelerate its cap consequence to the release season', () => {
    const contract = baseContract({
      guaranteedAmount: fact(80_000),
      auditDetails: {
        ...baseContract().auditDetails,
        guaranteedBaseBySeason: fact([
          { season: 2026, amount: 20_000 },
          { season: 2027, amount: 60_000 },
        ]),
      },
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'future_guarantee_acceleration_timing_unsupported',
    );
    expect(result.simTerms).toBeUndefined();
  });

  it('represents sourced future guaranteed base with nominal Madden-clear release consequences', () => {
    const contract = baseContract({
      guaranteedAmount: fact(80_000),
      auditDetails: {
        ...baseContract().auditDetails,
        guaranteedBaseBySeason: fact([
          { season: 2026, amount: 20_000 },
          { season: 2027, amount: 60_000 },
        ]),
      },
    });

    const result = auditContractRepresentability(contract, productionRules());
    expect(result.status).toBe('documented_transform');
    expect(result.reasons).toEqual([]);
    expect(result.transforms.map((transform) => transform.code)).toContain(
      'future_guarantee_to_nominal_guaranteed_base',
    );
    expect(result.simTerms?.years.map((year) => year.guaranteedBase)).toEqual([
      20_000, 60_000,
    ]);
  });

  it('refuses future guarantees when the ruleset would erase them on an early release', () => {
    const contract = baseContract({
      guaranteedAmount: fact(60_000),
      auditDetails: {
        ...baseContract().auditDetails,
        guaranteedBaseBySeason: fact([
          { season: 2026, amount: 0 },
          { season: 2027, amount: 60_000 },
        ]),
      },
    });
    const tx = rules();
    const incompatible: TransactionRulesV1 = {
      ...tx,
      contracts: {
        ...tx.contracts,
        guaranteedFutureBaseOnRelease: false,
      },
    };

    const result = auditContractRepresentability(contract, incompatible);
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'future_guarantee_release_treatment_mismatch',
    );
    expect(result.simTerms).toBeUndefined();
  });

  it.each([
    ['option_year', 'option_year_unsupported'],
    ['void_year', 'void_year_unsupported'],
    ['incentive', 'incentive_unsupported'],
    ['option_bonus', 'option_bonus_unsupported'],
    ['workout_bonus', 'workout_bonus_unsupported'],
    ['per_game_bonus', 'per_game_bonus_unsupported'],
    ['guaranteed_roster_bonus', 'guaranteed_roster_bonus_unsupported'],
  ] as const)(
    'refuses %s because the current contract domain cannot preserve its management consequences',
    (kind, expectedCode) => {
      const contract = baseContract({
        auditDetails: {
          ...baseContract().auditDetails,
          structuralTerms: [term(kind)],
        },
      });

      const result = auditContractRepresentability(contract, rules());
      expect(result.status).toBe('not_representable');
      expect(result.reasons.map((reason) => reason.code)).toContain(
        expectedCode,
      );
      expect(result.simTerms).toBeUndefined();
    },
  );

  it.each(['workout_bonus', 'per_game_bonus'] as const)(
    'documents a Madden-style fixed-bonus conversion for %s instead of requiring a new contract mechanic',
    (kind) => {
      const contract = baseContract({
        auditDetails: {
          ...baseContract().auditDetails,
          structuralTerms: [
            {
              kind,
              season: 2027,
              amount: 2_500,
              sourceIds: ['contract-source'],
            },
          ],
        },
      });

      const result = auditContractRepresentability(contract, rules());
      expect(result.status).toBe('documented_transform');
      expect(result.reasons).toEqual([]);
      expect(result.transforms).toContainEqual(
        expect.objectContaining({
          code: 'fixed_noncore_bonus_to_roster_bonus',
          sourceIds: ['contract-source'],
        }),
      );
      expect(
        result.simTerms?.years.find((year) => year.season === 2027)
          ?.rosterBonus,
      ).toBe(12_500);
    },
  );

  it('blocks a sourced veteran salary-benefit cap treatment until the cap formula is modeled', () => {
    const contract = baseContract({
      auditDetails: {
        ...baseContract().auditDetails,
        salaryCapTreatment: fact('veteran_salary_benefit'),
      },
    });

    const result = auditContractRepresentability(contract, productionRules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'veteran_salary_benefit_unsupported',
    );
  });

  it('uses a documented transform for a one-year aggregate guarantee with only one possible allocation', () => {
    const contract = baseContract({
      endSeason: fact(2026),
      baseSalaryBySeason: fact([{ season: 2026, amount: 100_000 }]),
      signingBonus: fact(40_000),
      guaranteedAmount: fact(70_000),
      auditDetails: {
        rosterBonusBySeason: fact([{ season: 2026, amount: 5_000 }]),
        aggregateGuaranteeScope: 'total_guaranteed_cash',
        structuralTerms: [],
        completeness: 'complete_public_economic_terms',
      },
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('documented_transform');
    expect(result.transforms).toEqual([
      expect.objectContaining({
        code: 'aggregate_guarantee_to_single_season_base_guarantee',
        preserves: ['cash', 'cap', 'release', 'trade'],
      }),
    ]);
    expect(result.simTerms?.years).toEqual([
      expect.objectContaining({ guaranteedBase: 30_000 }),
    ]);
  });

  it('refuses a multi-year aggregate guarantee when its per-season allocation is unknown', () => {
    const contract = baseContract({
      guaranteedAmount: fact(80_000),
      auditDetails: {
        rosterBonusBySeason: fact([
          { season: 2026, amount: 5_000 },
          { season: 2027, amount: 10_000 },
        ]),
        aggregateGuaranteeScope: 'total_guaranteed_cash',
        structuralTerms: [],
        completeness: 'complete_public_economic_terms',
      },
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'aggregate_guarantee_allocation_unknown',
    );
  });

  it('refuses an aggregate guarantee whose signing-bonus/base-salary scope is unknown', () => {
    const contract = baseContract({
      signingBonus: fact(20_000),
      guaranteedAmount: fact(50_000),
      auditDetails: {
        ...baseContract().auditDetails,
        guaranteedBaseBySeason: undefined,
        aggregateGuaranteeScope: 'mixed_or_unknown',
      },
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'aggregate_guarantee_scope_unknown',
    );
  });

  it('refuses explicit guaranteed-base detail that disagrees with the sourced aggregate guarantee', () => {
    const contract = baseContract({
      guaranteedAmount: fact(90_000),
      auditDetails: {
        ...baseContract().auditDetails,
        guaranteedBaseBySeason: fact([
          { season: 2026, amount: 20_000 },
          { season: 2027, amount: 30_000 },
        ]),
      },
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'guarantee_total_mismatch',
    );
  });

  it('fails closed when public economic detail is not complete enough to prove exactness', () => {
    const contract = baseContract({
      auditDetails: {
        ...baseContract().auditDetails,
        completeness: 'partial_public_economic_terms',
      },
    });

    const result = auditContractRepresentability(contract, rules());
    expect(result.status).toBe('not_representable');
    expect(result.reasons.map((reason) => reason.code)).toContain(
      'economic_detail_incomplete',
    );
  });

  it('is deterministic and never mutates the acquired reference contract', () => {
    const contract = baseContract();
    const before = JSON.stringify(contract);
    const a = auditContractRepresentability(contract, rules());
    const b = auditContractRepresentability(structuredClone(contract), rules());

    expect(a).toEqual(b);
    expect(JSON.stringify(contract)).toBe(before);
  });

  it('builds a deterministic batch report with exact, transformed and blocking counts', () => {
    const transformed = baseContract({
      referenceContractId: 'contract-b',
      endSeason: fact(2026),
      baseSalaryBySeason: fact([{ season: 2026, amount: 100_000 }]),
      guaranteedAmount: fact(30_000),
      auditDetails: {
        rosterBonusBySeason: fact([{ season: 2026, amount: 5_000 }]),
        aggregateGuaranteeScope: 'base_salary_only',
        structuralTerms: [],
        completeness: 'complete_public_economic_terms',
      },
    });
    const blocked = baseContract({
      referenceContractId: 'contract-c',
      auditDetails: {
        ...baseContract().auditDetails,
        structuralTerms: [term('void_year', 2028)],
      },
    });
    const exact = baseContract({ referenceContractId: 'contract-a' });

    const report = auditReferenceContracts(
      [blocked, transformed, exact],
      rules(),
    );
    expect(report.summary).toEqual({
      total: 3,
      exact: 1,
      documentedTransform: 1,
      notRepresentable: 1,
    });
    expect(report.results.map((result) => result.referenceContractId)).toEqual([
      'contract-a',
      'contract-b',
      'contract-c',
    ]);
    expect(report.blockingReasonCodes).toEqual(['void_year_unsupported']);
    expect(report.productionSeedBlocked).toBe(true);
  });

  it('reports no blocker when every acquired contract is representable', () => {
    const report = auditReferenceContracts(
      [baseContract({ referenceContractId: 'contract-a' })],
      rules(),
    );
    expect(report.productionSeedBlocked).toBe(false);
    expect(report.blockingReasonCodes).toEqual([]);
  });
});
