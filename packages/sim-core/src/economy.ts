import {
  ManifestFormatError,
  asRecord,
  asSafeInt,
  requireExactKeys,
} from './provenance';
import { SimDate } from './simDate';

/**
 * Money and ruleset-owned transaction mechanics (Package C). Money is a NON-NEGATIVE SAFE
 * INTEGER in a ruleset-declared synthetic unit. There is no authoritative floating point
 * money anywhere: every operation here either returns an exact integer or throws.
 */
declare const moneyBrand: unique symbol;
export type MoneyAmount = number & { readonly [moneyBrand]: 'MoneyAmount' };

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

export const isMoneyAmount = (v: unknown): v is MoneyAmount =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

export const moneyAmount = (v: unknown): MoneyAmount => {
  if (!isMoneyAmount(v))
    throw new MoneyError(
      `money must be a non-negative safe integer, got ${String(v)}`,
    );
  return v;
};

export const addMoney = (a: MoneyAmount, b: MoneyAmount): MoneyAmount =>
  moneyAmount(a + b);

/** Exact difference; throws rather than going negative. */
export const subtractMoney = (a: MoneyAmount, b: MoneyAmount): MoneyAmount => {
  if (b > a) throw new MoneyError(`money would go negative: ${a} - ${b}`);
  return moneyAmount(a - b);
};

export const sumMoney = (xs: readonly MoneyAmount[]): MoneyAmount =>
  xs.reduce<MoneyAmount>((acc, x) => addMoney(acc, x), 0 as MoneyAmount);

export const ZERO_MONEY = 0 as MoneyAmount;

// ---------------------------------------------------------------------------
// TransactionRulesV1
// ---------------------------------------------------------------------------

export type RosterLimits = {
  readonly activeRosterLimit: number;
  readonly reserveRosterLimit: number;
  readonly practiceSquadLimit: number;
};

export type RosterLimitWindow = RosterLimits & {
  /** Inclusive timezone-free logical dates `YYYY-MM-DD`. */
  readonly startDate: string;
  readonly endDate: string;
  /** Whether an offseason international roster exemption consumes an active slot in this window. */
  readonly internationalExemptCountsAgainstActive?: boolean;
};

export const NFL_2026_FINAL_ROSTER_REDUCTION_DATE = '2026-08-30' as const;

export type Nfl2026PreseasonRosterDesignationPolicy = {
  readonly version: 'nfl_2026_preseason_designations_v1';
  readonly finalReductionDate: typeof NFL_2026_FINAL_ROSTER_REDUCTION_DATE;
};

export type TransactionSeasonRules = RosterLimits & {
  readonly season: number;
  readonly salaryCap: MoneyAmount;
  /** Optional date-specific overrides. Gaps fall back to the season-wide limits above. */
  readonly rosterLimitWindows?: readonly RosterLimitWindow[];
  /** Optional production list-transition timing. Omission preserves legacy behavior. */
  readonly rosterDesignationPolicy?: Nfl2026PreseasonRosterDesignationPolicy;
  /** Timezone-free logical dates `YYYY-MM-DD`. */
  readonly freeAgencyOpen: string;
  readonly freeAgencyClose: string;
  readonly tradeDeadline: string;
  readonly draftDate: string;
};

export type CreditedSeasonMinimumSalaryTier = {
  readonly minCreditedSeasons: number;
  readonly maxCreditedSeasons: number | null;
  readonly amount: MoneyAmount;
};

export const NFL_2026_BASE_SALARY_CAP = moneyAmount(301_200_000);
export const NFL_2026_OFFSEASON_TOP_CONTRACT_COUNT = 51;
export const NFL_2026_REGULAR_SEASON_START = '2026-09-09';
export const NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS = [
  {
    minCreditedSeasons: 0,
    maxCreditedSeasons: 0,
    amount: moneyAmount(885_000),
  },
  {
    minCreditedSeasons: 1,
    maxCreditedSeasons: 1,
    amount: moneyAmount(1_005_000),
  },
  {
    minCreditedSeasons: 2,
    maxCreditedSeasons: 2,
    amount: moneyAmount(1_075_000),
  },
  {
    minCreditedSeasons: 3,
    maxCreditedSeasons: 3,
    amount: moneyAmount(1_145_000),
  },
  {
    minCreditedSeasons: 4,
    maxCreditedSeasons: 6,
    amount: moneyAmount(1_215_000),
  },
  {
    minCreditedSeasons: 7,
    maxCreditedSeasons: null,
    amount: moneyAmount(1_300_000),
  },
] as const satisfies readonly CreditedSeasonMinimumSalaryTier[];

export type Nfl2026PreseasonCapPolicy = {
  readonly offseasonTopContractCount: number;
  readonly regularSeasonStart: string;
  readonly minimumBaseSalaryByCreditedSeasons: readonly CreditedSeasonMinimumSalaryTier[];
};

export type Nfl2026SigningBonusAccountingPolicy = {
  readonly version: 'nfl_2026_signing_bonus_v1';
  readonly postJune1DesignationLimit: number;
  /** Full 2026 offseason accounting declaration; omission means signing-bonus semantics only. */
  readonly preseason?: Nfl2026PreseasonCapPolicy;
};

export type ContractRules = {
  readonly minYears: number;
  readonly maxYears: number;
  readonly signingBonusProrationMaxYears: number;
  readonly minimumBaseSalary: MoneyAmount;
  readonly guaranteedFutureBaseOnRelease: boolean;
  readonly signingBonusStaysWithOriginalClubOnTrade: boolean;
  /** Optional production cap-accounting semantics. Omission preserves frozen legacy behavior. */
  readonly capAccounting?: Nfl2026SigningBonusAccountingPolicy;
};

export type MarketRules = {
  readonly defaultOfferValidityDays: number;
  readonly futurePickTradeHorizonSeasons: number;
  readonly resolutionPolicy: 'checkpoint';
};

export type WaiverPolicy = 'all' | 'none';

export const NFL_2026_VETERAN_WAIVER_THRESHOLD_CREDITED_SEASONS = 4;
export const NFL_2026_VETERAN_WAIVER_START = '2026-11-11';
export const NFL_2026_VETERAN_WAIVER_END = '2027-02-14';

export type Nfl2026WaiverEligibilityPolicy = {
  readonly version: 'nfl_2026_credited_seasons_v1';
  readonly veteranThresholdCreditedSeasons: 4;
  readonly veteranWaiverWindow: {
    readonly startDate: '2026-11-11';
    readonly endDate: '2027-02-14';
  };
};

export type WaiverRules = {
  readonly claimWindowDays: number;
  readonly releasedPlayerWaiverPolicy: WaiverPolicy;
  readonly claimWinnerMovesToEnd: boolean;
  /** Optional production eligibility refinement. Omission preserves frozen blanket behavior. */
  readonly eligibility?: Nfl2026WaiverEligibilityPolicy;
};

export type RookieContractRule = {
  readonly round: number;
  readonly years: number;
  readonly baseSalaryBySeason: readonly MoneyAmount[];
  readonly signingBonus: MoneyAmount;
};

export type DraftRules = {
  readonly rounds: number;
  readonly rookieContractByRound: readonly RookieContractRule[];
};

export type TransactionRulesV1 = {
  readonly moneyUnit: 'synthetic-unit';
  readonly seasonRules: readonly TransactionSeasonRules[];
  readonly contracts: ContractRules;
  readonly market: MarketRules;
  readonly waivers: WaiverRules;
  readonly draft: DraftRules;
};

const fail = (path: string, message: string): never => {
  throw new ManifestFormatError(`${path}: ${message}`);
};

const asMoney = (v: unknown, path: string): MoneyAmount => {
  if (!isMoneyAmount(v))
    return fail(
      path,
      'must be a non-negative safe integer (no floats, no negatives)',
    );
  return v;
};

const asBool = (v: unknown, path: string): boolean => {
  if (typeof v !== 'boolean') return fail(path, 'must be a boolean');
  return v;
};

const asDate = (v: unknown, path: string): string => {
  if (!SimDate.isValidISO(v))
    return fail(path, 'must be a valid YYYY-MM-DD logical date');
  return v;
};

const asArray = (v: unknown, path: string): readonly unknown[] => {
  if (!Array.isArray(v)) return fail(path, 'must be an array');
  return v as readonly unknown[];
};

const dateIndex = (iso: string): number => SimDate.parse(iso).epochDay;

const parseRosterLimitWindow = (
  value: unknown,
  path: string,
  season: number,
): RosterLimitWindow => {
  const row = asRecord(value, path);
  requireExactKeys(
    row,
    [
      'startDate',
      'endDate',
      'activeRosterLimit',
      'reserveRosterLimit',
      'practiceSquadLimit',
    ],
    ['internationalExemptCountsAgainstActive'],
    path,
  );
  const startDate = asDate(row.startDate, `${path}.startDate`);
  const endDate = asDate(row.endDate, `${path}.endDate`);
  if (dateIndex(startDate) > dateIndex(endDate)) {
    fail(path, 'startDate must not be after endDate');
  }
  if (
    SimDate.parse(startDate).year !== season ||
    SimDate.parse(endDate).year !== season
  ) {
    fail(path, `roster-limit window dates must remain inside season ${season}`);
  }
  return {
    startDate,
    endDate,
    activeRosterLimit: asSafeInt(
      row.activeRosterLimit,
      `${path}.activeRosterLimit`,
      1,
      1000,
    ),
    reserveRosterLimit: asSafeInt(
      row.reserveRosterLimit,
      `${path}.reserveRosterLimit`,
      0,
      1000,
    ),
    practiceSquadLimit: asSafeInt(
      row.practiceSquadLimit,
      `${path}.practiceSquadLimit`,
      0,
      1000,
    ),
    ...(row.internationalExemptCountsAgainstActive === undefined
      ? {}
      : {
          internationalExemptCountsAgainstActive: asBool(
            row.internationalExemptCountsAgainstActive,
            `${path}.internationalExemptCountsAgainstActive`,
          ),
        }),
  };
};

const parseRosterDesignationPolicy = (
  value: unknown,
  path: string,
  season: number,
): Nfl2026PreseasonRosterDesignationPolicy => {
  if (season !== 2026) {
    fail(
      path,
      'nfl_2026_preseason_designations_v1 is valid only for season 2026',
    );
  }
  const row = asRecord(value, path);
  requireExactKeys(row, ['version', 'finalReductionDate'], [], path);
  if (row.version !== 'nfl_2026_preseason_designations_v1') {
    fail(`${path}.version`, 'unsupported roster-designation policy');
  }
  const finalReductionDate = asDate(
    row.finalReductionDate,
    `${path}.finalReductionDate`,
  );
  if (finalReductionDate !== NFL_2026_FINAL_ROSTER_REDUCTION_DATE) {
    fail(
      `${path}.finalReductionDate`,
      `must be ${NFL_2026_FINAL_ROSTER_REDUCTION_DATE} for the 2026 policy`,
    );
  }
  return {
    version: 'nfl_2026_preseason_designations_v1',
    finalReductionDate: NFL_2026_FINAL_ROSTER_REDUCTION_DATE,
  };
};

const parseSeason = (v: unknown, path: string): TransactionSeasonRules => {
  const r = asRecord(v, path);
  requireExactKeys(
    r,
    [
      'season',
      'salaryCap',
      'activeRosterLimit',
      'reserveRosterLimit',
      'practiceSquadLimit',
      'freeAgencyOpen',
      'freeAgencyClose',
      'tradeDeadline',
      'draftDate',
    ],
    ['rosterLimitWindows', 'rosterDesignationPolicy'],
    path,
  );
  const season = asSafeInt(r.season, `${path}.season`, 1900, 3000);
  const base: TransactionSeasonRules = {
    season,
    salaryCap: asMoney(r.salaryCap, `${path}.salaryCap`),
    activeRosterLimit: asSafeInt(
      r.activeRosterLimit,
      `${path}.activeRosterLimit`,
      1,
      1000,
    ),
    reserveRosterLimit: asSafeInt(
      r.reserveRosterLimit,
      `${path}.reserveRosterLimit`,
      0,
      1000,
    ),
    practiceSquadLimit: asSafeInt(
      r.practiceSquadLimit,
      `${path}.practiceSquadLimit`,
      0,
      1000,
    ),
    ...(r.rosterDesignationPolicy === undefined
      ? {}
      : {
          rosterDesignationPolicy: parseRosterDesignationPolicy(
            r.rosterDesignationPolicy,
            `${path}.rosterDesignationPolicy`,
            season,
          ),
        }),
    freeAgencyOpen: asDate(r.freeAgencyOpen, `${path}.freeAgencyOpen`),
    freeAgencyClose: asDate(r.freeAgencyClose, `${path}.freeAgencyClose`),
    tradeDeadline: asDate(r.tradeDeadline, `${path}.tradeDeadline`),
    draftDate: asDate(r.draftDate, `${path}.draftDate`),
  };
  if (dateIndex(base.freeAgencyOpen) > dateIndex(base.freeAgencyClose))
    fail(path, 'freeAgencyOpen must not be after freeAgencyClose');

  if (r.rosterLimitWindows === undefined) return base;
  const windows = asArray(
    r.rosterLimitWindows,
    `${path}.rosterLimitWindows`,
  ).map((window, index) =>
    parseRosterLimitWindow(
      window,
      `${path}.rosterLimitWindows[${index}]`,
      season,
    ),
  );
  if (windows.length === 0) {
    fail(`${path}.rosterLimitWindows`, 'must not be empty when declared');
  }
  for (let index = 1; index < windows.length; index += 1) {
    const previous = windows[index - 1]!;
    const current = windows[index]!;
    if (dateIndex(current.startDate) <= dateIndex(previous.endDate)) {
      fail(
        `${path}.rosterLimitWindows`,
        'windows must be listed in ascending order and must not overlap',
      );
    }
  }
  return { ...base, rosterLimitWindows: windows };
};

const parseNfl2026MinimumSalaryTable = (
  value: unknown,
  path: string,
): readonly CreditedSeasonMinimumSalaryTier[] => {
  const rows = asArray(value, path);
  if (rows.length !== NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS.length) {
    fail(
      path,
      'must contain the exact 2026 credited-season minimum salary tiers',
    );
  }
  return rows.map((value, index) => {
    const row = asRecord(value, `${path}[${index}]`);
    requireExactKeys(
      row,
      ['minCreditedSeasons', 'maxCreditedSeasons', 'amount'],
      [],
      `${path}[${index}]`,
    );
    const expected = NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS[index]!;
    const minCreditedSeasons = asSafeInt(
      row.minCreditedSeasons,
      `${path}[${index}].minCreditedSeasons`,
      0,
      100,
    );
    const maxCreditedSeasons =
      row.maxCreditedSeasons === null
        ? null
        : asSafeInt(
            row.maxCreditedSeasons,
            `${path}[${index}].maxCreditedSeasons`,
            0,
            100,
          );
    const amount = asMoney(row.amount, `${path}[${index}].amount`);
    if (
      minCreditedSeasons !== expected.minCreditedSeasons ||
      maxCreditedSeasons !== expected.maxCreditedSeasons ||
      amount !== expected.amount
    ) {
      fail(
        path,
        'must match the exact 2026 credited-season minimum salary table',
      );
    }
    return { minCreditedSeasons, maxCreditedSeasons, amount };
  });
};

const parseNfl2026PreseasonCap = (
  value: unknown,
  path: string,
): Nfl2026PreseasonCapPolicy => {
  const row = asRecord(value, path);
  requireExactKeys(
    row,
    [
      'offseasonTopContractCount',
      'regularSeasonStart',
      'minimumBaseSalaryByCreditedSeasons',
    ],
    [],
    path,
  );
  const offseasonTopContractCount = asSafeInt(
    row.offseasonTopContractCount,
    `${path}.offseasonTopContractCount`,
    1,
    1000,
  );
  if (offseasonTopContractCount !== NFL_2026_OFFSEASON_TOP_CONTRACT_COUNT) {
    fail(
      `${path}.offseasonTopContractCount`,
      `must be ${NFL_2026_OFFSEASON_TOP_CONTRACT_COUNT} for the 2026 policy`,
    );
  }
  const regularSeasonStart = asDate(
    row.regularSeasonStart,
    `${path}.regularSeasonStart`,
  );
  if (regularSeasonStart !== NFL_2026_REGULAR_SEASON_START) {
    fail(
      `${path}.regularSeasonStart`,
      `must be ${NFL_2026_REGULAR_SEASON_START} for the 2026 policy`,
    );
  }
  return {
    offseasonTopContractCount,
    regularSeasonStart,
    minimumBaseSalaryByCreditedSeasons: parseNfl2026MinimumSalaryTable(
      row.minimumBaseSalaryByCreditedSeasons,
      `${path}.minimumBaseSalaryByCreditedSeasons`,
    ),
  };
};

const parseCapAccounting = (
  value: unknown,
  path: string,
): Nfl2026SigningBonusAccountingPolicy => {
  const row = asRecord(value, path);
  requireExactKeys(
    row,
    ['version', 'postJune1DesignationLimit'],
    ['preseason'],
    path,
  );
  if (row.version !== 'nfl_2026_signing_bonus_v1') {
    fail(`${path}.version`, 'unsupported cap-accounting policy');
  }
  return {
    version: 'nfl_2026_signing_bonus_v1',
    postJune1DesignationLimit: asSafeInt(
      row.postJune1DesignationLimit,
      `${path}.postJune1DesignationLimit`,
      0,
      100,
    ),
    ...(row.preseason === undefined
      ? {}
      : {
          preseason: parseNfl2026PreseasonCap(
            row.preseason,
            `${path}.preseason`,
          ),
        }),
  };
};

const parseContracts = (v: unknown, path: string): ContractRules => {
  const r = asRecord(v, path);
  requireExactKeys(
    r,
    [
      'minYears',
      'maxYears',
      'signingBonusProrationMaxYears',
      'minimumBaseSalary',
      'guaranteedFutureBaseOnRelease',
      'signingBonusStaysWithOriginalClubOnTrade',
    ],
    ['capAccounting'],
    path,
  );
  const out: ContractRules = {
    minYears: asSafeInt(r.minYears, `${path}.minYears`, 1, 30),
    maxYears: asSafeInt(r.maxYears, `${path}.maxYears`, 1, 30),
    signingBonusProrationMaxYears: asSafeInt(
      r.signingBonusProrationMaxYears,
      `${path}.signingBonusProrationMaxYears`,
      1,
      30,
    ),
    minimumBaseSalary: asMoney(
      r.minimumBaseSalary,
      `${path}.minimumBaseSalary`,
    ),
    guaranteedFutureBaseOnRelease: asBool(
      r.guaranteedFutureBaseOnRelease,
      `${path}.guaranteedFutureBaseOnRelease`,
    ),
    signingBonusStaysWithOriginalClubOnTrade: asBool(
      r.signingBonusStaysWithOriginalClubOnTrade,
      `${path}.signingBonusStaysWithOriginalClubOnTrade`,
    ),
    ...(r.capAccounting === undefined
      ? {}
      : {
          capAccounting: parseCapAccounting(
            r.capAccounting,
            `${path}.capAccounting`,
          ),
        }),
  };
  if (out.minYears > out.maxYears)
    fail(path, 'minYears must not exceed maxYears');
  if (out.capAccounting !== undefined) {
    if (out.signingBonusProrationMaxYears !== 5) {
      fail(
        `${path}.signingBonusProrationMaxYears`,
        'must be 5 for the nfl_2026_signing_bonus_v1 policy',
      );
    }
    if (!out.guaranteedFutureBaseOnRelease) {
      fail(
        `${path}.guaranteedFutureBaseOnRelease`,
        'must preserve future guaranteed base under the nfl_2026_signing_bonus_v1 policy',
      );
    }
    if (!out.signingBonusStaysWithOriginalClubOnTrade) {
      fail(
        `${path}.signingBonusStaysWithOriginalClubOnTrade`,
        'must keep signing-bonus proration with the original club under the nfl_2026_signing_bonus_v1 policy',
      );
    }
    if (out.capAccounting.postJune1DesignationLimit !== 2) {
      fail(
        `${path}.capAccounting.postJune1DesignationLimit`,
        'must be 2 for the nfl_2026_signing_bonus_v1 policy',
      );
    }
  }
  return out;
};

const parseMarket = (v: unknown, path: string): MarketRules => {
  const r = asRecord(v, path);
  requireExactKeys(
    r,
    [
      'defaultOfferValidityDays',
      'futurePickTradeHorizonSeasons',
      'resolutionPolicy',
    ],
    [],
    path,
  );
  if (r.resolutionPolicy !== 'checkpoint')
    fail(`${path}.resolutionPolicy`, 'unsupported policy (only "checkpoint")');
  return {
    defaultOfferValidityDays: asSafeInt(
      r.defaultOfferValidityDays,
      `${path}.defaultOfferValidityDays`,
      1,
      3650,
    ),
    futurePickTradeHorizonSeasons: asSafeInt(
      r.futurePickTradeHorizonSeasons,
      `${path}.futurePickTradeHorizonSeasons`,
      0,
      20,
    ),
    resolutionPolicy: 'checkpoint',
  };
};

const parseNfl2026WaiverEligibility = (
  value: unknown,
  path: string,
): Nfl2026WaiverEligibilityPolicy => {
  const row = asRecord(value, path);
  requireExactKeys(
    row,
    ['version', 'veteranThresholdCreditedSeasons', 'veteranWaiverWindow'],
    [],
    path,
  );
  if (row.version !== 'nfl_2026_credited_seasons_v1') {
    fail(`${path}.version`, 'unsupported waiver-eligibility policy');
  }
  const threshold = asSafeInt(
    row.veteranThresholdCreditedSeasons,
    `${path}.veteranThresholdCreditedSeasons`,
    0,
    100,
  );
  if (threshold !== NFL_2026_VETERAN_WAIVER_THRESHOLD_CREDITED_SEASONS) {
    fail(
      `${path}.veteranThresholdCreditedSeasons`,
      `must be ${NFL_2026_VETERAN_WAIVER_THRESHOLD_CREDITED_SEASONS} for the 2026 policy`,
    );
  }
  const window = asRecord(
    row.veteranWaiverWindow,
    `${path}.veteranWaiverWindow`,
  );
  requireExactKeys(
    window,
    ['startDate', 'endDate'],
    [],
    `${path}.veteranWaiverWindow`,
  );
  const startDate = asDate(
    window.startDate,
    `${path}.veteranWaiverWindow.startDate`,
  );
  const endDate = asDate(window.endDate, `${path}.veteranWaiverWindow.endDate`);
  if (startDate !== NFL_2026_VETERAN_WAIVER_START) {
    fail(
      `${path}.veteranWaiverWindow.startDate`,
      `must be ${NFL_2026_VETERAN_WAIVER_START} for the 2026 policy`,
    );
  }
  if (endDate !== NFL_2026_VETERAN_WAIVER_END) {
    fail(
      `${path}.veteranWaiverWindow.endDate`,
      `must be ${NFL_2026_VETERAN_WAIVER_END} for the 2026 policy`,
    );
  }
  return {
    version: 'nfl_2026_credited_seasons_v1',
    veteranThresholdCreditedSeasons:
      NFL_2026_VETERAN_WAIVER_THRESHOLD_CREDITED_SEASONS,
    veteranWaiverWindow: {
      startDate: NFL_2026_VETERAN_WAIVER_START,
      endDate: NFL_2026_VETERAN_WAIVER_END,
    },
  };
};

const parseWaivers = (v: unknown, path: string): WaiverRules => {
  const r = asRecord(v, path);
  requireExactKeys(
    r,
    ['claimWindowDays', 'releasedPlayerWaiverPolicy', 'claimWinnerMovesToEnd'],
    ['eligibility'],
    path,
  );
  const policy = r.releasedPlayerWaiverPolicy;
  if (policy !== 'all' && policy !== 'none')
    fail(
      `${path}.releasedPlayerWaiverPolicy`,
      'unsupported policy (only "all" or "none")',
    );
  const eligibility =
    r.eligibility === undefined
      ? undefined
      : parseNfl2026WaiverEligibility(r.eligibility, `${path}.eligibility`);
  if (eligibility !== undefined && policy !== 'all') {
    fail(
      `${path}.releasedPlayerWaiverPolicy`,
      'the 2026 waiver-eligibility refinement requires legacy blanket policy "all"',
    );
  }
  return {
    claimWindowDays: asSafeInt(
      r.claimWindowDays,
      `${path}.claimWindowDays`,
      1,
      365,
    ),
    releasedPlayerWaiverPolicy: policy as WaiverPolicy,
    claimWinnerMovesToEnd: asBool(
      r.claimWinnerMovesToEnd,
      `${path}.claimWinnerMovesToEnd`,
    ),
    ...(eligibility === undefined ? {} : { eligibility }),
  };
};

const parseRookie = (v: unknown, path: string): RookieContractRule => {
  const r = asRecord(v, path);
  requireExactKeys(
    r,
    ['round', 'years', 'baseSalaryBySeason', 'signingBonus'],
    [],
    path,
  );
  const years = asSafeInt(r.years, `${path}.years`, 1, 30);
  const salaries = asArray(
    r.baseSalaryBySeason,
    `${path}.baseSalaryBySeason`,
  ).map((m, i) => asMoney(m, `${path}.baseSalaryBySeason[${i}]`));
  if (salaries.length !== years)
    fail(
      path,
      'baseSalaryBySeason must have exactly one amount per contract year',
    );
  return {
    round: asSafeInt(r.round, `${path}.round`, 1, 100),
    years,
    baseSalaryBySeason: salaries,
    signingBonus: asMoney(r.signingBonus, `${path}.signingBonus`),
  };
};

const parseDraft = (
  v: unknown,
  path: string,
  contracts: ContractRules,
): DraftRules => {
  const r = asRecord(v, path);
  requireExactKeys(r, ['rounds', 'rookieContractByRound'], [], path);
  const rounds = asSafeInt(r.rounds, `${path}.rounds`, 1, 100);
  const rules = asArray(
    r.rookieContractByRound,
    `${path}.rookieContractByRound`,
  ).map((x, i) => parseRookie(x, `${path}.rookieContractByRound[${i}]`));
  const seen = new Set<number>();
  for (const rule of rules) {
    if (seen.has(rule.round))
      fail(path, `duplicate rookie contract rule for round ${rule.round}`);
    seen.add(rule.round);
    if (rule.round > rounds)
      fail(path, `rookie contract rule for round ${rule.round} exceeds rounds`);
    if (rule.years < contracts.minYears || rule.years > contracts.maxYears)
      fail(
        path,
        `round ${rule.round} rookie years violate contract term bounds`,
      );
    if (rule.baseSalaryBySeason.some((m) => m < contracts.minimumBaseSalary))
      fail(
        path,
        `round ${rule.round} rookie base salary below the contract minimum`,
      );
  }
  for (let round = 1; round <= rounds; round += 1)
    if (!seen.has(round))
      fail(path, `missing rookie contract rule for round ${round}`);
  rules.forEach((rule, i) => {
    if (rule.round !== i + 1)
      fail(
        path,
        'rookieContractByRound must be listed in ascending round order',
      );
  });
  return { rounds, rookieContractByRound: rules };
};

/**
 * Parse/validate untrusted transaction rules. A pure normalizer: the result carries exactly
 * the declared fields, so it can sit inside a content-hashed ruleset body.
 */
export const parseTransactionRulesV1 = (
  v: unknown,
  path: string,
): TransactionRulesV1 => {
  const r = asRecord(v, path);
  requireExactKeys(
    r,
    ['moneyUnit', 'seasonRules', 'contracts', 'market', 'waivers', 'draft'],
    [],
    path,
  );
  if (r.moneyUnit !== 'synthetic-unit')
    fail(`${path}.moneyUnit`, 'unsupported money unit (only "synthetic-unit")');
  const seasonRules = asArray(r.seasonRules, `${path}.seasonRules`).map(
    (s, i) => parseSeason(s, `${path}.seasonRules[${i}]`),
  );
  if (seasonRules.length === 0)
    fail(`${path}.seasonRules`, 'at least one season is required');
  for (let i = 1; i < seasonRules.length; i += 1) {
    const prev = seasonRules[i - 1]!.season;
    const cur = seasonRules[i]!.season;
    if (cur === prev) fail(`${path}.seasonRules`, `duplicate season ${cur}`);
    if (cur < prev)
      fail(`${path}.seasonRules`, 'seasons must be listed in ascending order');
  }
  const contracts = parseContracts(r.contracts, `${path}.contracts`);
  if (contracts.capAccounting?.preseason !== undefined) {
    const season2026 =
      seasonRules.find((season) => season.season === 2026) ??
      fail(
        `${path}.seasonRules`,
        'the 2026 preseason cap policy requires a declared 2026 season',
      );
    if (season2026.salaryCap !== NFL_2026_BASE_SALARY_CAP) {
      fail(
        `${path}.seasonRules`,
        `the 2026 preseason cap policy requires the ${NFL_2026_BASE_SALARY_CAP} league base salary cap`,
      );
    }
  }
  return {
    moneyUnit: 'synthetic-unit',
    seasonRules,
    contracts,
    market: parseMarket(r.market, `${path}.market`),
    waivers: parseWaivers(r.waivers, `${path}.waivers`),
    draft: parseDraft(r.draft, `${path}.draft`, contracts),
  };
};

// ---------------------------------------------------------------------------
// Pure helpers used by Package C commands
// ---------------------------------------------------------------------------

/** Package C actions need transaction rules; a ruleset without them fails closed. */
export class MissingTransactionRulesError extends Error {
  constructor(rulesetId: string) {
    super(
      `Ruleset "${rulesetId}" declares no transaction rules; Package C transaction actions fail closed`,
    );
    this.name = 'MissingTransactionRulesError';
  }
}

export class UnknownTransactionSeasonError extends Error {
  constructor(season: number) {
    super(
      `The active ruleset declares no transaction rules for season ${season}`,
    );
    this.name = 'UnknownTransactionSeasonError';
  }
}

export const requireTransactionRules = (ruleset: {
  readonly rulesetId: string;
  readonly rules: { readonly transactions?: TransactionRulesV1 };
}): TransactionRulesV1 => {
  const tx = ruleset.rules.transactions;
  if (tx === undefined)
    throw new MissingTransactionRulesError(ruleset.rulesetId);
  return tx;
};

export const transactionSeasonRules = (
  tx: TransactionRulesV1,
  season: number,
): TransactionSeasonRules => {
  const found = tx.seasonRules.find((s) => s.season === season);
  if (found === undefined) throw new UnknownTransactionSeasonError(season);
  return found;
};

/** Effective roster limits for one simulation date. Optional windows are inclusive. */
export const rosterDesignationPolicyForDate = (
  tx: TransactionRulesV1,
  date: string,
): Nfl2026PreseasonRosterDesignationPolicy | undefined =>
  transactionSeasonRules(tx, SimDate.parse(date).year).rosterDesignationPolicy;

export const rosterLimitsForDate = (
  tx: TransactionRulesV1,
  date: string,
): RosterLimits & {
  readonly internationalExemptCountsAgainstActive?: boolean;
} => {
  const parsed = SimDate.parse(date);
  const season = transactionSeasonRules(tx, parsed.year);
  const window = season.rosterLimitWindows?.find(
    (candidate) => candidate.startDate <= date && date <= candidate.endDate,
  );
  return window === undefined
    ? {
        activeRosterLimit: season.activeRosterLimit,
        reserveRosterLimit: season.reserveRosterLimit,
        practiceSquadLimit: season.practiceSquadLimit,
      }
    : {
        activeRosterLimit: window.activeRosterLimit,
        reserveRosterLimit: window.reserveRosterLimit,
        practiceSquadLimit: window.practiceSquadLimit,
        ...(window.internationalExemptCountsAgainstActive === undefined
          ? {}
          : {
              internationalExemptCountsAgainstActive:
                window.internationalExemptCountsAgainstActive,
            }),
      };
};

/**
 * Deterministic integer signing-bonus proration. The bonus is spread over
 * `min(years, signingBonusProrationMaxYears)` seasons: every season gets the integer
 * quotient and the remainder is handed out one unit at a time in season order, earliest
 * first. The result has one entry per contract year (zero after the proration window) and
 * always sums back to exactly the bonus.
 */
export const prorateSigningBonus = (
  contracts: ContractRules,
  signingBonus: MoneyAmount,
  years: number,
): readonly MoneyAmount[] => {
  if (!Number.isSafeInteger(years) || years < 1)
    throw new MoneyError(
      `contract years must be a positive integer, got ${String(years)}`,
    );
  const window = Math.min(years, contracts.signingBonusProrationMaxYears);
  const base = Math.floor(signingBonus / window);
  const remainder = signingBonus - base * window;
  const out: MoneyAmount[] = [];
  for (let i = 0; i < years; i += 1)
    out.push(
      i < window ? moneyAmount(base + (i < remainder ? 1 : 0)) : ZERO_MONEY,
    );
  return out;
};
