import {
  NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS,
  NFL_2026_REGULAR_SEASON_START,
} from '@sport-sim/sim-core';
import type { HistoricalSeasonEconomics } from './historicalContractSource';

export type PreseasonMinimumSfaSummary = {
  readonly team: string;
  readonly contractType: string;
  readonly signedSeason: number;
  readonly years: number;
  readonly totalValue: number;
  readonly averagePerYear: number;
  readonly guarantees: number;
  readonly leagueEntrySeason: number;
  readonly cutoff: string;
};

export type PreseasonMinimumSfaRejectReason =
  | 'wrong_contract_shape'
  | 'league_entry_not_same_season'
  | 'cutoff_not_preseason'
  | 'value_not_exact_zero_cs_minimum'
  | 'guarantees_nonzero';

export type PreseasonMinimumSfaRecoveryResult =
  | {
      readonly status: 'recovered';
      readonly transform: '2026_first_season_zero_cs_minimum_sfa';
      readonly creditedSeasonsAtCutoff: 0;
      readonly seasonEconomics: readonly HistoricalSeasonEconomics[];
    }
  | {
      readonly status: 'rejected';
      readonly reason: PreseasonMinimumSfaRejectReason;
    };

const safeMoney = (value: number): boolean =>
  Number.isSafeInteger(value) && value >= 0;

const zeroCreditedSeasonMinimum = Number(
  NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS.find(
    (tier) => tier.minCreditedSeasons === 0 && tier.maxCreditedSeasons === 0,
  )?.amount,
);

export type PreseasonAbsoluteFloorSfaSummary = Omit<
  PreseasonMinimumSfaSummary,
  'leagueEntrySeason'
>;

export type PreseasonAbsoluteFloorSfaRejectReason =
  | 'wrong_contract_shape'
  | 'cutoff_not_preseason'
  | 'value_not_absolute_floor'
  | 'guarantees_nonzero';

export type PreseasonAbsoluteFloorSfaRecoveryResult =
  | {
      readonly status: 'recovered';
      readonly transform: '2026_absolute_floor_minimum_sfa';
      readonly seasonEconomics: readonly HistoricalSeasonEconomics[];
    }
  | {
      readonly status: 'rejected';
      readonly reason: PreseasonAbsoluteFloorSfaRejectReason;
    };

export type PreseasonKnownCreditedSeasonSfaSummary =
  PreseasonAbsoluteFloorSfaSummary & {
    readonly creditedSeasonsAtCutoff: number;
  };

export type PreseasonKnownCreditedSeasonSfaRejectReason =
  | 'wrong_contract_shape'
  | 'credited_seasons_invalid'
  | 'cutoff_not_preseason'
  | 'value_not_exact_minimum'
  | 'guarantees_nonzero';

export type PreseasonKnownCreditedSeasonSfaRecoveryResult =
  | {
      readonly status: 'recovered';
      readonly transform: '2026_known_credited_season_minimum_sfa';
      readonly creditedSeasonsAtCutoff: number;
      readonly seasonEconomics: readonly HistoricalSeasonEconomics[];
    }
  | {
      readonly status: 'rejected';
      readonly reason: PreseasonKnownCreditedSeasonSfaRejectReason;
    };

const exactMinimumEconomics = (
  team: string,
  amount: number,
): readonly HistoricalSeasonEconomics[] => [
  {
    season: 2026,
    team: team.trim(),
    baseSalary: amount,
    proratedBonus: 0,
    optionBonus: 0,
    rosterBonus: 0,
    guaranteedSalary: 0,
    capNumber: amount,
    cashPaid: amount,
    workoutBonus: 0,
    perGameRosterBonus: 0,
    otherBonus: 0,
  },
];

const exactFloorEconomics = (
  team: string,
): readonly HistoricalSeasonEconomics[] =>
  exactMinimumEconomics(team, zeroCreditedSeasonMinimum);

const minimumForCreditedSeasons = (creditedSeasons: number): number | null => {
  const tier = NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS.find(
    (entry) =>
      creditedSeasons >= entry.minCreditedSeasons &&
      (entry.maxCreditedSeasons === null ||
        creditedSeasons <= entry.maxCreditedSeasons),
  );
  return tier ? Number(tier.amount) : null;
};

export const recoverPreseasonMinimumSfaEconomics = (
  summary: PreseasonMinimumSfaSummary,
): PreseasonMinimumSfaRecoveryResult => {
  if (
    summary.team.trim().length === 0 ||
    summary.contractType !== 'SFA' ||
    summary.signedSeason !== 2026 ||
    summary.years !== 1 ||
    !safeMoney(summary.totalValue) ||
    !safeMoney(summary.averagePerYear) ||
    !safeMoney(summary.guarantees)
  ) {
    return { status: 'rejected', reason: 'wrong_contract_shape' };
  }

  if (summary.leagueEntrySeason !== summary.signedSeason) {
    return { status: 'rejected', reason: 'league_entry_not_same_season' };
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(summary.cutoff) ||
    summary.cutoff >= NFL_2026_REGULAR_SEASON_START
  ) {
    return { status: 'rejected', reason: 'cutoff_not_preseason' };
  }

  if (summary.guarantees !== 0) {
    return { status: 'rejected', reason: 'guarantees_nonzero' };
  }

  if (
    summary.totalValue !== zeroCreditedSeasonMinimum ||
    summary.averagePerYear !== zeroCreditedSeasonMinimum
  ) {
    return {
      status: 'rejected',
      reason: 'value_not_exact_zero_cs_minimum',
    };
  }

  return {
    status: 'recovered',
    transform: '2026_first_season_zero_cs_minimum_sfa',
    creditedSeasonsAtCutoff: 0,
    seasonEconomics: exactFloorEconomics(summary.team),
  };
};

export const recoverPreseasonAbsoluteFloorSfaEconomics = (
  summary: PreseasonAbsoluteFloorSfaSummary,
): PreseasonAbsoluteFloorSfaRecoveryResult => {
  if (
    summary.team.trim().length === 0 ||
    summary.contractType !== 'SFA' ||
    summary.signedSeason !== 2026 ||
    summary.years !== 1 ||
    !safeMoney(summary.totalValue) ||
    !safeMoney(summary.averagePerYear) ||
    !safeMoney(summary.guarantees)
  ) {
    return { status: 'rejected', reason: 'wrong_contract_shape' };
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(summary.cutoff) ||
    summary.cutoff >= NFL_2026_REGULAR_SEASON_START
  ) {
    return { status: 'rejected', reason: 'cutoff_not_preseason' };
  }

  if (summary.guarantees !== 0) {
    return { status: 'rejected', reason: 'guarantees_nonzero' };
  }

  if (
    summary.totalValue !== zeroCreditedSeasonMinimum ||
    summary.averagePerYear !== zeroCreditedSeasonMinimum
  ) {
    return { status: 'rejected', reason: 'value_not_absolute_floor' };
  }

  return {
    status: 'recovered',
    transform: '2026_absolute_floor_minimum_sfa',
    seasonEconomics: exactFloorEconomics(summary.team),
  };
};

export const recoverPreseasonKnownCreditedSeasonSfaEconomics = (
  summary: PreseasonKnownCreditedSeasonSfaSummary,
): PreseasonKnownCreditedSeasonSfaRecoveryResult => {
  if (
    summary.team.trim().length === 0 ||
    summary.contractType !== 'SFA' ||
    summary.signedSeason !== 2026 ||
    summary.years !== 1 ||
    !safeMoney(summary.totalValue) ||
    !safeMoney(summary.averagePerYear) ||
    !safeMoney(summary.guarantees)
  ) {
    return { status: 'rejected', reason: 'wrong_contract_shape' };
  }
  if (
    !Number.isSafeInteger(summary.creditedSeasonsAtCutoff) ||
    summary.creditedSeasonsAtCutoff < 0
  ) {
    return { status: 'rejected', reason: 'credited_seasons_invalid' };
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(summary.cutoff) ||
    summary.cutoff >= NFL_2026_REGULAR_SEASON_START
  ) {
    return { status: 'rejected', reason: 'cutoff_not_preseason' };
  }
  if (summary.guarantees !== 0) {
    return { status: 'rejected', reason: 'guarantees_nonzero' };
  }
  const minimum = minimumForCreditedSeasons(summary.creditedSeasonsAtCutoff);
  if (
    minimum === null ||
    summary.totalValue !== minimum ||
    summary.averagePerYear !== minimum
  ) {
    return { status: 'rejected', reason: 'value_not_exact_minimum' };
  }
  return {
    status: 'recovered',
    transform: '2026_known_credited_season_minimum_sfa',
    creditedSeasonsAtCutoff: summary.creditedSeasonsAtCutoff,
    seasonEconomics: exactMinimumEconomics(summary.team, minimum),
  };
};
