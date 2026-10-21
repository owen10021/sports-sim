import { describe, expect, it } from 'vitest';
import {
  normalizeHistoricalContractHistory,
  normalizeHistoricalSeasonHistory,
} from '../src/index';

const table = (names: string[], rows: unknown[][]) => ({
  names,
  columns: names.map((_, column) => rows.map((row) => row[column])),
});

describe('historical OTC contract source normalization', () => {
  it('deduplicates exact repeated season rows and converts source millions to integer dollars', () => {
    const source = table(
      [
        'year',
        'team',
        'base_salary',
        'prorated_bonus',
        'roster_bonus',
        'guaranteed_salary',
        'cap_number',
        'cash_paid',
      ],
      [
        ['2026', 'Falcons', 1.5, 1.25, 0, 1.5, 3.26, 4.51],
        ['2026', 'Falcons', 1.5, 1.25, 0, 1.5, 3.26, 4.51],
        ['2027', 'Falcons', 3.48, 1.25, 0.5, 0, 5.74, 4.49],
        ['Total', 'Total', 4.98, 2.5, 0.5, 1.5, 9, 9],
      ],
    );

    expect(normalizeHistoricalSeasonHistory(source)).toEqual([
      {
        season: 2026,
        team: 'Falcons',
        baseSalary: 1_500_000,
        proratedBonus: 1_250_000,
        optionBonus: null,
        rosterBonus: 0,
        guaranteedSalary: 1_500_000,
        capNumber: 3_260_000,
        cashPaid: 4_510_000,
        workoutBonus: null,
        perGameRosterBonus: null,
        otherBonus: null,
      },
      {
        season: 2027,
        team: 'Falcons',
        baseSalary: 3_480_000,
        proratedBonus: 1_250_000,
        optionBonus: null,
        rosterBonus: 500_000,
        guaranteedSalary: 0,
        capNumber: 5_740_000,
        cashPaid: 4_490_000,
        workoutBonus: null,
        perGameRosterBonus: null,
        otherBonus: null,
      },
    ]);
  });

  it('drops the all-null phantom row used by an empty nested season table', () => {
    expect(
      normalizeHistoricalSeasonHistory(
        table(
          ['year', 'team', 'base_salary', 'cap_number'],
          [[null, null, null, null]],
        ),
      ),
    ).toEqual([]);
  });

  it('preserves distinct same-season rows instead of merging ambiguous contract states', () => {
    const source = table(
      ['year', 'team', 'base_salary', 'cap_number'],
      [
        ['2026', 'Broncos', 1.215, 1.215],
        ['2026', 'Broncos', 1.3, 1.3],
      ],
    );

    expect(normalizeHistoricalSeasonHistory(source)).toHaveLength(2);
  });

  it('deduplicates exact repeated contract-history rows without changing their meaning', () => {
    const source = table(
      [
        'team',
        'contract_type',
        'status',
        'year_signed',
        'yrs',
        'total',
        'apy',
        'guarantees',
        'amount_earned',
        'percent_earned',
        'effective_apy',
      ],
      [
        ['Chiefs', 'Other', 'Active', 2026, 7, 448, 64, 95.55, 0, 0, 0],
        ['Chiefs', 'Other', 'Active', 2026, 7, 448, 64, 95.55, 0, 0, 0],
      ],
    );

    expect(normalizeHistoricalContractHistory(source)).toEqual([
      {
        team: 'Chiefs',
        contractType: 'Other',
        status: 'Active',
        signedSeason: 2026,
        years: 7,
        totalValue: 448_000_000,
        averagePerYear: 64_000_000,
        guarantees: 95_550_000,
        amountEarned: 0,
        percentEarnedBp: 0,
        effectiveAveragePerYear: 0,
      },
    ]);
  });

  it('preserves a source-null practice-contract term instead of inventing years', () => {
    const source = table(
      [
        'team',
        'contract_type',
        'status',
        'year_signed',
        'yrs',
        'total',
        'apy',
        'guarantees',
        'amount_earned',
        'percent_earned',
        'effective_apy',
      ],
      [
        [
          'Vikings',
          'Practice',
          'Expired',
          2017,
          null,
          0.1224,
          0.1224,
          0,
          0.0216,
          0.176,
          0.0216,
        ],
      ],
    );

    expect(normalizeHistoricalContractHistory(source)).toEqual([
      expect.objectContaining({
        team: 'Vikings',
        contractType: 'Practice',
        status: 'Expired',
        signedSeason: 2017,
        years: null,
      }),
    ]);
  });

  it('preserves a source-empty contract type as unknown instead of guessing a category', () => {
    const source = table(
      [
        'team',
        'contract_type',
        'status',
        'year_signed',
        'yrs',
        'total',
        'apy',
        'guarantees',
        'amount_earned',
        'percent_earned',
        'effective_apy',
      ],
      [['Texans', '', 'Elevated', 2020, 1, 0.170282, 0.170282, 0, 0, 0, 0]],
    );

    expect(normalizeHistoricalContractHistory(source)).toEqual([
      expect.objectContaining({
        team: 'Texans',
        contractType: null,
        status: 'Elevated',
        signedSeason: 2020,
        years: 1,
      }),
    ]);
  });

  it('preserves R numeric NA values as null while rejecting non-missing infinities', () => {
    const season = table(
      ['year', 'team', 'base_salary', 'option_bonus', 'cap_number'],
      [['2026', 'Jets', 1.3, Number.NaN, 1.3]],
    );
    expect(normalizeHistoricalSeasonHistory(season)).toEqual([
      expect.objectContaining({ optionBonus: null }),
    ]);

    const history = table(
      [
        'team',
        'contract_type',
        'status',
        'year_signed',
        'yrs',
        'total',
        'apy',
        'guarantees',
        'amount_earned',
        'percent_earned',
        'effective_apy',
      ],
      [
        [
          'Jets',
          'Other',
          'Active',
          2026,
          Number.NaN,
          1.3,
          1.3,
          0,
          0,
          Number.NaN,
          0,
        ],
      ],
    );
    expect(normalizeHistoricalContractHistory(history)).toEqual([
      expect.objectContaining({ years: null, percentEarnedBp: null }),
    ]);

    expect(() =>
      normalizeHistoricalSeasonHistory(
        table(
          ['year', 'team', 'base_salary'],
          [['2026', 'Jets', Number.POSITIVE_INFINITY]],
        ),
      ),
    ).toThrow(/base_salary/i);
  });

  it('is byte-stable across cloned source tables', () => {
    const source = table(
      ['year', 'team', 'base_salary', 'cap_number'],
      [['2026', 'Steelers', 22, 22.5]],
    );
    const a = normalizeHistoricalSeasonHistory(source);
    const b = normalizeHistoricalSeasonHistory(structuredClone(source));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('fails closed on malformed column lengths and non-numeric money', () => {
    expect(() =>
      normalizeHistoricalSeasonHistory({
        names: ['year', 'team'],
        columns: [['2026'], ['Falcons', 'Chiefs']],
      }),
    ).toThrow(/column length/i);

    expect(() =>
      normalizeHistoricalSeasonHistory(
        table(
          ['year', 'team', 'base_salary', 'cap_number'],
          [['2026', 'Falcons', 'unknown', 3.26]],
        ),
      ),
    ).toThrow(/base_salary/i);
  });
});
