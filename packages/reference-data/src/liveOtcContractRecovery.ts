import type { HistoricalSeasonEconomics } from './historicalContractSource';

export type LiveOtcContractFingerprint = {
  readonly team: string;
  readonly contractType: string | null;
  readonly signedSeason: number;
  readonly years: number;
  readonly totalValue: number;
  readonly averagePerYear: number;
  readonly guarantees: number;
};

export type LiveOtcContractRecoveryResult =
  | {
      readonly status: 'recovered';
      readonly contractTeam: string;
      readonly seasonEconomics: readonly HistoricalSeasonEconomics[];
    }
  | {
      readonly status: 'rejected';
      readonly reason:
        | 'active_contract_fingerprint_missing'
        | 'active_contract_fingerprint_ambiguous'
        | 'season_economics_incomplete';
    };

type MarkdownRow = Readonly<Record<string, string>>;

type LiveContractHistoryRow = {
  readonly team: string;
  readonly contractType: string | null;
  readonly status: string;
  readonly signedSeason: number;
  readonly years: number;
  readonly totalValue: number | null;
  readonly averagePerYear: number | null;
  readonly guarantees: number | null;
};

const clean = (value: string): string => value.replaceAll('**', '').trim();

const cells = (line: string): string[] =>
  line
    .split('|')
    .slice(1, -1)
    .map((value) => clean(value));

const parseMoney = (value: string | undefined): number | null => {
  if (value === undefined) return null;
  const text = clean(value);
  if (text.length === 0 || text === '--') return null;
  const match = /^\(?\$([\d,]+)\)?$/.exec(text);
  if (!match) throw new TypeError(`invalid OTC money field: ${value}`);
  const amount = Number(match[1]!.replaceAll(',', ''));
  if (!Number.isSafeInteger(amount)) {
    throw new TypeError(
      `OTC money field is outside safe integer range: ${value}`,
    );
  }
  return amount;
};

const parseInteger = (value: string | undefined, field: string): number => {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new TypeError(`invalid OTC ${field}: ${value ?? '<missing>'}`);
  }
  return parsed;
};

const teamName = (value: string): string =>
  clean(value).replace(/^\[([^\]]+)\]\([^)]*\)$/, '$1');

const uniqueRows = (rows: readonly MarkdownRow[]): readonly MarkdownRow[] => [
  ...new Map(rows.map((row) => [JSON.stringify(row), row])).values(),
];

const findTable = (
  lines: readonly string[],
  heading: string,
  headerPrefix: string,
): {
  readonly headers: readonly string[];
  readonly rows: readonly MarkdownRow[];
} | null => {
  const start = lines.findIndex((line) => line === heading);
  if (start < 0) return null;

  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]!;
    if (line.startsWith('#### ') && index > start + 1) return null;
    if (!line.startsWith(headerPrefix)) continue;

    const headers = cells(line);
    const rows: MarkdownRow[] = [];
    let sawRow = false;
    for (let rowIndex = index + 2; rowIndex < lines.length; rowIndex += 1) {
      const rowLine = lines[rowIndex]!;
      if (!rowLine.startsWith('|')) {
        if (!sawRow && rowLine.length === 0) continue;
        break;
      }
      if (/^\|\s*\|?\s*$/.test(rowLine)) continue;
      const values = cells(rowLine);
      if (
        values.length < headers.length ||
        values.every((value) => value.length === 0)
      ) {
        continue;
      }
      rows.push(
        Object.fromEntries(
          headers.map((header, cellIndex) => [header, values[cellIndex] ?? '']),
        ),
      );
      sawRow = true;
    }
    return { headers, rows: uniqueRows(rows) };
  }
  return null;
};

const findCashDue = (
  lines: readonly string[],
): Readonly<Record<number, number | null>> => {
  for (let index = 0; index < lines.length - 2; index += 1) {
    if (!/^\|\s*\|\s*20\d\d\s*\|/.test(lines[index]!)) continue;
    const years = cells(lines[index]!)
      .slice(1)
      .map((value) => Number(value));
    if (years.length === 0 || years.some((year) => !Number.isSafeInteger(year)))
      continue;

    for (
      let rowIndex = index + 1;
      rowIndex < Math.min(index + 8, lines.length);
      rowIndex += 1
    ) {
      const line = lines[rowIndex]!;
      if (!line.startsWith('|')) break;
      const values = cells(line);
      if (values[0] !== 'Cash Due') continue;
      return Object.fromEntries(
        years.map((year, yearIndex) => [
          year,
          parseMoney(values[yearIndex + 1]),
        ]),
      );
    }
  }
  return {};
};

const field = (
  row: MarkdownRow,
  ...names: readonly string[]
): string | undefined => {
  for (const name of names) {
    if (name in row) return row[name];
  }
  return undefined;
};

const parseContractHistory = (
  rows: readonly MarkdownRow[],
): readonly LiveContractHistoryRow[] =>
  rows.map((row) => ({
    team: teamName(row.Team ?? ''),
    contractType: clean(row['Contract Type'] ?? '') || null,
    status: clean(row.Status ?? ''),
    signedSeason: parseInteger(row['Year Signed'], 'contract year signed'),
    years: parseInteger(row.Yrs, 'contract years'),
    totalValue: parseMoney(row.Total),
    averagePerYear: parseMoney(row.APY),
    guarantees: parseMoney(row.Guarantees),
  }));

const sameFingerprint = (
  row: LiveContractHistoryRow,
  expected: LiveOtcContractFingerprint,
): boolean =>
  row.status === 'Active' &&
  row.team === expected.team &&
  row.contractType === expected.contractType &&
  row.signedSeason === expected.signedSeason &&
  row.years === expected.years &&
  row.totalValue === expected.totalValue &&
  row.averagePerYear === expected.averagePerYear &&
  row.guarantees === expected.guarantees;

export const recoverLiveOtcContractEconomics = (
  markdown: string,
  expected: LiveOtcContractFingerprint,
): LiveOtcContractRecoveryResult => {
  const lines = markdown
    .replaceAll('\r\n', '\n')
    .split('\n')
    .map((line) => line.trim());
  const historyTable = findTable(
    lines,
    '#### Contract History',
    '| Team | Contract Type |',
  );
  if (!historyTable) {
    return {
      status: 'rejected',
      reason: 'active_contract_fingerprint_missing',
    };
  }

  const matches = parseContractHistory(historyTable.rows).filter((row) =>
    sameFingerprint(row, expected),
  );
  if (matches.length === 0) {
    return {
      status: 'rejected',
      reason: 'active_contract_fingerprint_missing',
    };
  }
  if (matches.length > 1) {
    return {
      status: 'rejected',
      reason: 'active_contract_fingerprint_ambiguous',
    };
  }

  const currentTable = findTable(lines, '#### Current Contract', '| Year |');
  if (!currentTable) {
    return { status: 'rejected', reason: 'season_economics_incomplete' };
  }
  const cashDue = findCashDue(lines);
  const economics = currentTable.rows
    .filter((row) => /^20\d\d$/.test(row.Year ?? ''))
    .map<HistoricalSeasonEconomics>((row) => ({
      season: Number(row.Year),
      team: matches[0]!.team,
      baseSalary: parseMoney(field(row, 'Base Salary')),
      proratedBonus: parseMoney(
        field(row, 'Prorated Signing Bonus', 'Prorated Bonus'),
      ),
      optionBonus: parseMoney(
        field(row, 'Option Bonus', 'Prorated Option Bonus'),
      ),
      rosterBonus: parseMoney(field(row, 'Roster Bonus')),
      guaranteedSalary: parseMoney(field(row, 'Guaranteed Salary')),
      capNumber: parseMoney(field(row, 'Cap Number')),
      cashPaid: cashDue[Number(row.Year)] ?? null,
      workoutBonus: parseMoney(field(row, 'Workout Bonus')),
      perGameRosterBonus: parseMoney(
        field(row, 'Per Game Roster Bonus', 'Per Game Bonus'),
      ),
      otherBonus: parseMoney(field(row, 'Other Bonus')),
    }));

  const expectedSeasons = Array.from(
    { length: expected.years },
    (_, offset) => expected.signedSeason + offset,
  );
  const actualSeasons = economics.map((row) => row.season);
  const complete =
    JSON.stringify(actualSeasons) === JSON.stringify(expectedSeasons) &&
    economics.every(
      (row) =>
        row.baseSalary !== null &&
        row.capNumber !== null &&
        row.cashPaid !== null,
    );
  if (!complete) {
    return { status: 'rejected', reason: 'season_economics_incomplete' };
  }

  return {
    status: 'recovered',
    contractTeam: matches[0]!.team,
    seasonEconomics: economics,
  };
};
