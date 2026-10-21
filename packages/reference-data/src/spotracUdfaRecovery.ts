import type { HistoricalSeasonEconomics } from './historicalContractSource';

export type SpotracUdfaContractSummary = {
  readonly team: string;
  readonly signedSeason: number;
  readonly years: number;
  readonly totalValue: number;
  readonly signingBonus: number | null;
  readonly practicalGuarantee: number | null;
};

export type SpotracUdfaRecoveryRejectReason =
  | 'wrong_contract_shape'
  | 'signing_bonus_missing'
  | 'practical_guarantee_missing'
  | 'guarantee_below_signing_bonus'
  | 'value_does_not_force_cba_floor'
  | 'signing_bonus_proration_ambiguous';

export type SpotracUdfaRecoveryResult =
  | {
      readonly status: 'recovered';
      readonly transform: '2026_udfa_cba_floor_plus_even_signing_proration';
      readonly aggregateGuarantee: number;
      readonly guaranteedBaseUnallocated: number;
      readonly guaranteeAllocation: 'signing_only' | 'base_allocation_unknown';
      readonly seasonEconomics: readonly HistoricalSeasonEconomics[];
    }
  | {
      readonly status: 'rejected';
      readonly reason: SpotracUdfaRecoveryRejectReason;
    };

/**
 * Article 26 minimum Paragraph 5 salaries for a first-contract player who enters
 * the league in 2026 and earns one credited season in each preceding contract year.
 * Source: 2020 NFL CBA Article 26 §1(a): 2026/0 CS, 2027/1 CS, 2028/2 CS.
 */
export const NFL_2026_THREE_YEAR_ROOKIE_CBA_FLOOR = [
  { season: 2026, baseSalary: 885_000 },
  { season: 2027, baseSalary: 1_050_000 },
  { season: 2028, baseSalary: 1_165_000 },
] as const;

const safeNonNegativeInteger = (value: number): boolean =>
  Number.isSafeInteger(value) && value >= 0;

export const recoverSpotracUdfaEconomics = (
  summary: SpotracUdfaContractSummary,
): SpotracUdfaRecoveryResult => {
  if (
    summary.signedSeason !== 2026 ||
    summary.years !== NFL_2026_THREE_YEAR_ROOKIE_CBA_FLOOR.length ||
    summary.team.trim().length === 0 ||
    !safeNonNegativeInteger(summary.totalValue)
  ) {
    return { status: 'rejected', reason: 'wrong_contract_shape' };
  }
  if (summary.signingBonus === null) {
    return { status: 'rejected', reason: 'signing_bonus_missing' };
  }
  if (summary.practicalGuarantee === null) {
    return { status: 'rejected', reason: 'practical_guarantee_missing' };
  }
  if (
    !safeNonNegativeInteger(summary.signingBonus) ||
    !safeNonNegativeInteger(summary.practicalGuarantee)
  ) {
    return { status: 'rejected', reason: 'wrong_contract_shape' };
  }
  if (summary.practicalGuarantee < summary.signingBonus) {
    return { status: 'rejected', reason: 'guarantee_below_signing_bonus' };
  }

  const minimumBaseTotal = NFL_2026_THREE_YEAR_ROOKIE_CBA_FLOOR.reduce(
    (total, row) => total + row.baseSalary,
    0,
  );
  if (summary.totalValue !== minimumBaseTotal + summary.signingBonus) {
    return { status: 'rejected', reason: 'value_does_not_force_cba_floor' };
  }
  if (summary.signingBonus % summary.years !== 0) {
    return { status: 'rejected', reason: 'signing_bonus_proration_ambiguous' };
  }

  const signingBonus = summary.signingBonus;
  const practicalGuarantee = summary.practicalGuarantee;
  const annualProration = signingBonus / summary.years;
  const guaranteedBaseUnallocated = practicalGuarantee - signingBonus;
  const guaranteeAllocation =
    guaranteedBaseUnallocated === 0
      ? 'signing_only'
      : 'base_allocation_unknown';

  const seasonEconomics = NFL_2026_THREE_YEAR_ROOKIE_CBA_FLOOR.map(
    ({ season, baseSalary }, index): HistoricalSeasonEconomics => ({
      season,
      team: summary.team.trim(),
      baseSalary,
      proratedBonus: annualProration,
      optionBonus: 0,
      rosterBonus: 0,
      guaranteedSalary: guaranteeAllocation === 'signing_only' ? 0 : null,
      capNumber: baseSalary + annualProration,
      cashPaid: baseSalary + (index === 0 ? signingBonus : 0),
      workoutBonus: 0,
      perGameRosterBonus: 0,
      otherBonus: 0,
    }),
  );

  return {
    status: 'recovered',
    transform: '2026_udfa_cba_floor_plus_even_signing_proration',
    aggregateGuarantee: practicalGuarantee,
    guaranteedBaseUnallocated,
    guaranteeAllocation,
    seasonEconomics,
  };
};
