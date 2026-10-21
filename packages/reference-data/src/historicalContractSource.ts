export type HistoricalSourceTable = {
  readonly names: readonly string[];
  readonly columns: readonly (readonly unknown[])[];
};

export type HistoricalSeasonEconomics = {
  readonly season: number;
  readonly team: string;
  readonly baseSalary: number | null;
  readonly proratedBonus: number | null;
  readonly optionBonus: number | null;
  readonly rosterBonus: number | null;
  readonly guaranteedSalary: number | null;
  readonly capNumber: number | null;
  readonly cashPaid: number | null;
  readonly workoutBonus: number | null;
  readonly perGameRosterBonus: number | null;
  readonly otherBonus: number | null;
};

export type HistoricalContractSummary = {
  readonly team: string;
  readonly contractType: string | null;
  readonly status: string;
  readonly signedSeason: number;
  readonly years: number | null;
  readonly totalValue: number | null;
  readonly averagePerYear: number | null;
  readonly guarantees: number | null;
  readonly amountEarned: number | null;
  readonly percentEarnedBp: number | null;
  readonly effectiveAveragePerYear: number | null;
};

type SourceRow = Readonly<Record<string, unknown>>;

const rowsOf = (table: HistoricalSourceTable): readonly SourceRow[] => {
  if (table.names.length !== table.columns.length) {
    throw new TypeError('historical source names/columns length mismatch');
  }
  if (new Set(table.names).size !== table.names.length) {
    throw new TypeError('historical source contains duplicate column names');
  }

  const rowCount = table.columns[0]?.length ?? 0;
  for (const column of table.columns) {
    if (column.length !== rowCount) {
      throw new TypeError('historical source column length mismatch');
    }
  }

  return Array.from({ length: rowCount }, (_, rowIndex) =>
    Object.fromEntries(
      table.names.map((name, columnIndex) => [
        name,
        table.columns[columnIndex]![rowIndex],
      ]),
    ),
  );
};

const stringField = (row: SourceRow, name: string): string => {
  const value = row[name];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${name} must be a non-empty string`);
  }
  return value.trim();
};

const nullableStringField = (row: SourceRow, name: string): string | null => {
  const value = row[name];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new TypeError(`${name} must be a string or null`);
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const integerField = (row: SourceRow, name: string): number => {
  const value = row[name];
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d+$/.test(value.trim())
        ? Number(value)
        : Number.NaN;
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new TypeError(`${name} must be a non-negative integer`);
  }
  return parsed;
};

const isRNumericNA = (value: unknown): boolean =>
  typeof value === 'number' && Number.isNaN(value);

const nullableIntegerField = (row: SourceRow, name: string): number | null => {
  if (
    !(name in row) ||
    row[name] === null ||
    row[name] === undefined ||
    isRNumericNA(row[name])
  )
    return null;
  return integerField(row, name);
};

const moneyField = (row: SourceRow, name: string): number | null => {
  if (
    !(name in row) ||
    row[name] === null ||
    row[name] === undefined ||
    isRNumericNA(row[name])
  )
    return null;
  const value = row[name];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be numeric or null`);
  }
  const dollars = Math.round(value * 1_000_000);
  if (!Number.isSafeInteger(dollars)) {
    throw new TypeError(`${name} is outside safe integer dollar range`);
  }
  return dollars;
};

const shareBasisPoints = (row: SourceRow, name: string): number | null => {
  if (
    !(name in row) ||
    row[name] === null ||
    row[name] === undefined ||
    isRNumericNA(row[name])
  )
    return null;
  const value = row[name];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`${name} must be a non-negative numeric share or null`);
  }
  const basisPoints = Math.round(value * 10_000);
  if (!Number.isSafeInteger(basisPoints)) {
    throw new TypeError(`${name} is outside safe integer basis-point range`);
  }
  return basisPoints;
};

const dedupeExact = <T>(rows: readonly T[]): readonly T[] => {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const row of rows) {
    const key = JSON.stringify(row);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(row);
  }
  return result;
};

const isAllNull = (row: SourceRow): boolean =>
  Object.values(row).every((value) => value === null || value === undefined);

export const normalizeHistoricalSeasonHistory = (
  table: HistoricalSourceTable,
): readonly HistoricalSeasonEconomics[] => {
  const normalized: HistoricalSeasonEconomics[] = [];
  for (const row of rowsOf(table)) {
    if (isAllNull(row)) continue;
    if (row.year === 'Total') continue;

    normalized.push({
      season: integerField(row, 'year'),
      team: stringField(row, 'team'),
      baseSalary: moneyField(row, 'base_salary'),
      proratedBonus: moneyField(row, 'prorated_bonus'),
      optionBonus: moneyField(row, 'option_bonus'),
      rosterBonus: moneyField(row, 'roster_bonus'),
      guaranteedSalary: moneyField(row, 'guaranteed_salary'),
      capNumber: moneyField(row, 'cap_number'),
      cashPaid: moneyField(row, 'cash_paid'),
      workoutBonus: moneyField(row, 'workout_bonus'),
      perGameRosterBonus: moneyField(row, 'per_game_roster_bonus'),
      otherBonus: moneyField(row, 'other_bonus'),
    });
  }
  return dedupeExact(normalized);
};

export const normalizeHistoricalContractHistory = (
  table: HistoricalSourceTable,
): readonly HistoricalContractSummary[] => {
  const normalized: HistoricalContractSummary[] = [];
  for (const row of rowsOf(table)) {
    if (isAllNull(row)) continue;
    normalized.push({
      team: stringField(row, 'team'),
      contractType: nullableStringField(row, 'contract_type'),
      status: stringField(row, 'status'),
      signedSeason: integerField(row, 'year_signed'),
      years: nullableIntegerField(row, 'yrs'),
      totalValue: moneyField(row, 'total'),
      averagePerYear: moneyField(row, 'apy'),
      guarantees: moneyField(row, 'guarantees'),
      amountEarned: moneyField(row, 'amount_earned'),
      percentEarnedBp: shareBasisPoints(row, 'percent_earned'),
      effectiveAveragePerYear: moneyField(row, 'effective_apy'),
    });
  }
  return dedupeExact(normalized);
};
