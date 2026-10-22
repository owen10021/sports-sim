import { describe, expect, it } from 'vitest';
import {
  recoverPreseasonAbsoluteFloorSfaEconomics,
  recoverPreseasonKnownCreditedSeasonSfaEconomics,
  recoverPreseasonMinimumSfaEconomics,
} from '../src/index';

const summary = (overrides = {}) => ({
  team: 'Jets',
  contractType: 'SFA',
  signedSeason: 2026,
  years: 1,
  totalValue: 885_000,
  averagePerYear: 885_000,
  guarantees: 0,
  leagueEntrySeason: 2026,
  cutoff: '2026-08-05',
  ...overrides,
});

describe('preseason minimum SFA recovery', () => {
  it('recovers an exact one-year first-season SFA at the zero-credited-season minimum', () => {
    expect(recoverPreseasonMinimumSfaEconomics(summary())).toEqual({
      status: 'recovered',
      transform: '2026_first_season_zero_cs_minimum_sfa',
      creditedSeasonsAtCutoff: 0,
      seasonEconomics: [
        {
          season: 2026,
          team: 'Jets',
          baseSalary: 885_000,
          proratedBonus: 0,
          optionBonus: 0,
          rosterBonus: 0,
          guaranteedSalary: 0,
          capNumber: 885_000,
          cashPaid: 885_000,
          workoutBonus: 0,
          perGameRosterBonus: 0,
          otherBonus: 0,
        },
      ],
    });
  });

  it.each([
    ['wrong_contract_shape', { contractType: 'UDFA' }],
    ['wrong_contract_shape', { years: 2 }],
    ['league_entry_not_same_season', { leagueEntrySeason: 2025 }],
    ['cutoff_not_preseason', { cutoff: '2026-09-09' }],
    [
      'value_not_exact_zero_cs_minimum',
      { totalValue: 900_000, averagePerYear: 900_000 },
    ],
    ['value_not_exact_zero_cs_minimum', { averagePerYear: 880_000 }],
    ['guarantees_nonzero', { guarantees: 1 }],
  ] as const)('fails closed with %s', (reason, overrides) => {
    expect(recoverPreseasonMinimumSfaEconomics(summary(overrides))).toEqual({
      status: 'rejected',
      reason,
    });
  });
});

describe('preseason absolute-floor SFA recovery', () => {
  it('recovers a one-year SFA whose entire value equals the league-wide 2026 salary floor', () => {
    expect(
      recoverPreseasonAbsoluteFloorSfaEconomics({
        team: 'Buccaneers',
        contractType: 'SFA',
        signedSeason: 2026,
        years: 1,
        totalValue: 885_000,
        averagePerYear: 885_000,
        guarantees: 0,
        cutoff: '2026-08-05',
      }),
    ).toEqual({
      status: 'recovered',
      transform: '2026_absolute_floor_minimum_sfa',
      seasonEconomics: [
        {
          season: 2026,
          team: 'Buccaneers',
          baseSalary: 885_000,
          proratedBonus: 0,
          optionBonus: 0,
          rosterBonus: 0,
          guaranteedSalary: 0,
          capNumber: 885_000,
          cashPaid: 885_000,
          workoutBonus: 0,
          perGameRosterBonus: 0,
          otherBonus: 0,
        },
      ],
    });
  });

  it.each([
    ['wrong_contract_shape', { contractType: 'UDFA' }],
    ['wrong_contract_shape', { years: 2 }],
    ['cutoff_not_preseason', { cutoff: '2026-09-09' }],
    [
      'value_not_absolute_floor',
      { totalValue: 1_005_000, averagePerYear: 1_005_000 },
    ],
    ['value_not_absolute_floor', { averagePerYear: 880_000 }],
    ['guarantees_nonzero', { guarantees: 1 }],
  ] as const)('fails closed with %s', (reason, overrides) => {
    expect(
      recoverPreseasonAbsoluteFloorSfaEconomics({
        team: 'Buccaneers',
        contractType: 'SFA',
        signedSeason: 2026,
        years: 1,
        totalValue: 885_000,
        averagePerYear: 885_000,
        guarantees: 0,
        cutoff: '2026-08-05',
        ...overrides,
      }),
    ).toEqual({ status: 'rejected', reason });
  });
});

describe('preseason known-credited-season SFA recovery', () => {
  it('recovers an exact one-year SFA at the one-credited-season minimum', () => {
    expect(
      recoverPreseasonKnownCreditedSeasonSfaEconomics({
        team: '49ers',
        contractType: 'SFA',
        signedSeason: 2026,
        years: 1,
        totalValue: 1_005_000,
        averagePerYear: 1_005_000,
        guarantees: 0,
        creditedSeasonsAtCutoff: 1,
        cutoff: '2026-08-05',
      }),
    ).toEqual({
      status: 'recovered',
      transform: '2026_known_credited_season_minimum_sfa',
      creditedSeasonsAtCutoff: 1,
      seasonEconomics: [
        {
          season: 2026,
          team: '49ers',
          baseSalary: 1_005_000,
          proratedBonus: 0,
          optionBonus: 0,
          rosterBonus: 0,
          guaranteedSalary: 0,
          capNumber: 1_005_000,
          cashPaid: 1_005_000,
          workoutBonus: 0,
          perGameRosterBonus: 0,
          otherBonus: 0,
        },
      ],
    });
  });

  it.each([
    ['wrong_contract_shape', { contractType: 'UDFA' }],
    ['wrong_contract_shape', { years: 2 }],
    ['credited_seasons_invalid', { creditedSeasonsAtCutoff: -1 }],
    ['credited_seasons_invalid', { creditedSeasonsAtCutoff: 1.5 }],
    ['cutoff_not_preseason', { cutoff: '2026-09-09' }],
    [
      'value_not_exact_minimum',
      { totalValue: 885_000, averagePerYear: 885_000 },
    ],
    ['guarantees_nonzero', { guarantees: 1 }],
  ] as const)('fails closed with %s', (reason, overrides) => {
    expect(
      recoverPreseasonKnownCreditedSeasonSfaEconomics({
        team: '49ers',
        contractType: 'SFA',
        signedSeason: 2026,
        years: 1,
        totalValue: 1_005_000,
        averagePerYear: 1_005_000,
        guarantees: 0,
        creditedSeasonsAtCutoff: 1,
        cutoff: '2026-08-05',
        ...overrides,
      }),
    ).toEqual({ status: 'rejected', reason });
  });
});
