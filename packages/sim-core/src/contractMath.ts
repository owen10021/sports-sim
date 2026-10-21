import type {
  ContractAgreement,
  ContractTermsV1,
  ContractsState,
  SeasonAmount,
} from './contracts';
import {
  MoneyError,
  ZERO_MONEY,
  addMoney,
  moneyAmount,
  prorateSigningBonus,
  sumMoney,
  transactionSeasonRules,
  type ContractRules,
  type MoneyAmount,
  type TransactionRulesV1,
} from './economy';
import type { EntityId } from './ids';
import { SimDate } from './simDate';

/**
 * Integer-only contract and cap arithmetic. Everything here is a pure function of contract
 * records and the active ruleset; nothing is cached, so a cap figure can never disagree with
 * the contracts it summarizes.
 *
 * Treatment (ruleset-owned, see `ContractRules`):
 *  - cap charge of a season = base salary + roster bonus + that season's prorated signing
 *    bonus; the bonus is spread by `prorateSigningBonus` with the remainder going to the
 *    earliest seasons one unit at a time;
 *  - cash of a season = base salary + roster bonus, plus the whole signing bonus in the
 *    start season (it is paid at signing);
 *  - release in season R: nothing is accelerated, so each remaining prorated bonus stays in
 *    its scheduled season as dead cap. Guaranteed base counts in R always, and in later
 *    seasons only when `guaranteedFutureBaseOnRelease`. Roster bonuses and unguaranteed base
 *    vanish;
 *  - trade in season T: guaranteed money travels with the contract; the prorated bonus of
 *    seasons >= T stays with the sending club as dead cap when
 *    `signingBonusStaysWithOriginalClubOnTrade`, otherwise it travels too.
 */

const nonZero = (xs: readonly SeasonAmount[]): readonly SeasonAmount[] =>
  xs.filter((x) => x.amount > 0);

/** Problems that make contract terms illegal under the ruleset; `[]` means legal. */
export const contractTermsProblems = (
  tx: TransactionRulesV1,
  terms: ContractTermsV1,
): readonly string[] => {
  const problems: string[] = [];
  const rules = tx.contracts;
  const n = terms.years.length;
  if (n < rules.minYears || n > rules.maxYears)
    problems.push(
      `contract length ${n} is outside ${rules.minYears}..${rules.maxYears} years`,
    );
  terms.years.forEach((y, i) => {
    if (y.season !== terms.startSeason + i)
      problems.push(
        `year ${i + 1} is season ${y.season}, expected ${terms.startSeason + i} (seasons must be contiguous)`,
      );
    if (y.baseSalary < rules.minimumBaseSalary)
      problems.push(
        `season ${y.season} base salary ${y.baseSalary} is below the minimum ${rules.minimumBaseSalary}`,
      );
    if (y.guaranteedBase > y.baseSalary)
      problems.push(
        `season ${y.season} guaranteed base ${y.guaranteedBase} exceeds base salary ${y.baseSalary}`,
      );
  });
  const contractSeasons = new Set(terms.years.map((year) => year.season));
  const prepaidSeasons = new Set<number>();
  for (const row of terms.prepaidBonusProrationBySeason ?? []) {
    if (prepaidSeasons.has(row.season))
      problems.push(
        `prepaid bonus proration has duplicate season ${row.season}`,
      );
    prepaidSeasons.add(row.season);
    if (!contractSeasons.has(row.season))
      problems.push(
        `prepaid bonus proration season ${row.season} is outside the contract years`,
      );
  }
  return problems;
};

/** The bonus cap charge in each contract year (one entry per year, zeros included). */
export const bonusProration = (
  rules: ContractRules,
  terms: ContractTermsV1,
): readonly MoneyAmount[] => {
  const ordinary = prorateSigningBonus(
    rules,
    terms.signingBonus,
    terms.years.length,
  );
  const prepaid = new Map(
    (terms.prepaidBonusProrationBySeason ?? []).map((row) => [
      row.season,
      row.amount,
    ]),
  );
  return terms.years.map((year, index) =>
    addMoney(ordinary[index]!, prepaid.get(year.season) ?? ZERO_MONEY),
  );
};

/**
 * The unamortized signing-bonus charge an extension leaves behind: the replaced
 * agreement's bonus proration stays on the club's books for seasons >= `fromSeason`.
 */
export const extensionRetainedBonus = (
  rules: ContractRules,
  oldTerms: ContractTermsV1,
  fromSeason: number,
): readonly SeasonAmount[] => {
  const bonus = bonusProration(rules, oldTerms);
  return nonZero(
    oldTerms.years
      .map((y, i) => ({ season: y.season, amount: bonus[i]! }))
      .filter((x) => x.season >= fromSeason),
  );
};

/** Cap charge per contract season. */
export const capChargeBySeason = (
  rules: ContractRules,
  terms: ContractTermsV1,
): readonly SeasonAmount[] => {
  const bonus = bonusProration(rules, terms);
  return terms.years.map((y, i) => ({
    season: y.season,
    amount: sumMoney([y.baseSalary, y.rosterBonus, bonus[i]!]),
  }));
};

/** Cash paid per contract season; the signing bonus is paid in the start season. */
export const cashBySeason = (terms: ContractTermsV1): readonly SeasonAmount[] =>
  terms.years.map((y, i) => ({
    season: y.season,
    amount: sumMoney([
      y.baseSalary,
      y.rosterBonus,
      i === 0 ? terms.signingBonus : ZERO_MONEY,
    ]),
  }));

export type ReleaseImpact = {
  readonly deadCapBySeason: readonly SeasonAmount[];
  readonly guaranteedCashDue: MoneyAmount;
};

/** What survives the termination of a contract in `releaseSeason`. */
export const releaseImpact = (
  rules: ContractRules,
  terms: ContractTermsV1,
  releaseSeason: number,
): ReleaseImpact => {
  const bonus = bonusProration(rules, terms);
  const dead: SeasonAmount[] = [];
  const cash: MoneyAmount[] = [];
  terms.years.forEach((y, i) => {
    if (y.season < releaseSeason) return;
    const owed =
      y.season === releaseSeason || rules.guaranteedFutureBaseOnRelease
        ? y.guaranteedBase
        : ZERO_MONEY;
    cash.push(owed);
    dead.push({ season: y.season, amount: addMoney(bonus[i]!, owed) });
  });
  return { deadCapBySeason: nonZero(dead), guaranteedCashDue: sumMoney(cash) };
};

export type ContractDisposition = {
  /** Timezone-free logical transaction date. */
  readonly logicalDate: string;
  /** League year whose cap is currently active. */
  readonly leagueSeason: number;
  /** Release-only election that applies post-June-1 accounting before June 2. */
  readonly postJune1Designation?: boolean;
};

const afterJune1 = (
  disposition: ContractDisposition,
  allowDesignation: boolean,
): boolean => {
  if (!SimDate.isValidISO(disposition.logicalDate)) {
    throw new MoneyError(
      `contract disposition date must be YYYY-MM-DD, got ${disposition.logicalDate}`,
    );
  }
  const date = SimDate.parse(disposition.logicalDate);
  if (date.year !== disposition.leagueSeason) {
    throw new MoneyError(
      `contract disposition date ${disposition.logicalDate} does not belong to league season ${disposition.leagueSeason}`,
    );
  }
  return (
    (allowDesignation && disposition.postJune1Designation === true) ||
    date.epochDay > SimDate.parse(`${disposition.leagueSeason}-06-01`).epochDay
  );
};

/**
 * Date-aware production release accounting. Legacy rules delegate to `releaseImpact` exactly.
 * Under nfl_2026_signing_bonus_v1, ordinary pre-June-2 terminations accelerate remaining signing-bonus
 * proration into the current league year; post-June-1 treatment keeps current proration current
 * and accelerates future signing-bonus proration into the next year. Future guaranteed salary
 * fails closed until its CBA present-value semantics are modeled exactly.
 */
export const releaseImpactAt = (
  rules: ContractRules,
  terms: ContractTermsV1,
  disposition: ContractDisposition,
): ReleaseImpact => {
  if (rules.capAccounting?.version !== 'nfl_2026_signing_bonus_v1') {
    return releaseImpact(rules, terms, disposition.leagueSeason);
  }

  if (
    rules.guaranteedFutureBaseOnRelease &&
    terms.years.some(
      (year) =>
        year.season > disposition.leagueSeason && year.guaranteedBase > 0,
    )
  ) {
    throw new MoneyError(
      'nfl_2026_signing_bonus_v1 future guaranteed salary requires present value semantics that are not modeled',
    );
  }

  const split = afterJune1(disposition, true);
  const bonus = bonusProration(rules, terms);
  let currentDead = ZERO_MONEY;
  let futureDead = ZERO_MONEY;
  const cash: MoneyAmount[] = [];

  terms.years.forEach((year, index) => {
    if (year.season < disposition.leagueSeason) return;
    const owed =
      year.season === disposition.leagueSeason ||
      rules.guaranteedFutureBaseOnRelease
        ? year.guaranteedBase
        : ZERO_MONEY;
    cash.push(owed);
    // CBA 13.6(d)(iv): future guaranteed salary covered by the release
    // guarantee is included in Team Salary immediately at release. The
    // June-1 split applies to future signing-bonus proration, not this cash.
    currentDead = addMoney(currentDead, owed);
    if (split && year.season > disposition.leagueSeason) {
      futureDead = addMoney(futureDead, bonus[index]!);
    } else {
      currentDead = addMoney(currentDead, bonus[index]!);
    }
  });

  return {
    deadCapBySeason: nonZero([
      { season: disposition.leagueSeason, amount: currentDead },
      { season: disposition.leagueSeason + 1, amount: futureDead },
    ]),
    guaranteedCashDue: sumMoney(cash),
  };
};

export const assignedContractTerms = (
  rules: ContractRules,
  terms: ContractTermsV1,
  assignmentSeason: number,
): ContractTermsV1 => {
  if (!rules.signingBonusStaysWithOriginalClubOnTrade) return terms;
  const years = terms.years.filter((year) => year.season >= assignmentSeason);
  return {
    startSeason: years[0]?.season ?? terms.startSeason,
    years,
    signingBonus: ZERO_MONEY,
  };
};

export type TradeImpact = {
  /** Cap the receiving club takes on, by season (seasons >= the trade season). */
  readonly receiverCapBySeason: readonly SeasonAmount[];
  /** Dead cap the sending club keeps, by season. */
  readonly senderDeadCapBySeason: readonly SeasonAmount[];
};

/** How a contract's cap charges divide between two clubs when traded in `tradeSeason`. */
export const tradeImpact = (
  rules: ContractRules,
  terms: ContractTermsV1,
  tradeSeason: number,
): TradeImpact => {
  const bonus = bonusProration(rules, terms);
  const receiver: SeasonAmount[] = [];
  const sender: SeasonAmount[] = [];
  terms.years.forEach((y, i) => {
    if (y.season < tradeSeason) return;
    const stays = rules.signingBonusStaysWithOriginalClubOnTrade;
    receiver.push({
      season: y.season,
      amount: sumMoney([
        y.baseSalary,
        y.rosterBonus,
        stays ? ZERO_MONEY : bonus[i]!,
      ]),
    });
    sender.push({ season: y.season, amount: stays ? bonus[i]! : ZERO_MONEY });
  });
  return {
    receiverCapBySeason: receiver,
    senderDeadCapBySeason: nonZero(sender),
  };
};

/**
 * Date-aware assignment accounting. The receiving club assumes scheduled salary/roster-bonus
 * charges. When signing-bonus proration stays with the original club, remaining proration
 * accelerates using the same June 1 boundary as an ordinary NFL assignment; release-only
 * post-June-1 designation is intentionally ignored for trades.
 */
export const tradeImpactAt = (
  rules: ContractRules,
  terms: ContractTermsV1,
  disposition: ContractDisposition,
): TradeImpact => {
  if (rules.capAccounting?.version !== 'nfl_2026_signing_bonus_v1') {
    return tradeImpact(rules, terms, disposition.leagueSeason);
  }
  if (!rules.signingBonusStaysWithOriginalClubOnTrade) {
    return tradeImpact(rules, terms, disposition.leagueSeason);
  }

  const split = afterJune1(disposition, false);
  const bonus = bonusProration(rules, terms);
  const receiver: SeasonAmount[] = [];
  let currentDead = ZERO_MONEY;
  let futureDead = ZERO_MONEY;

  terms.years.forEach((year, index) => {
    if (year.season < disposition.leagueSeason) return;
    receiver.push({
      season: year.season,
      amount: sumMoney([year.baseSalary, year.rosterBonus]),
    });
    if (split && year.season > disposition.leagueSeason) {
      futureDead = addMoney(futureDead, bonus[index]!);
    } else {
      currentDead = addMoney(currentDead, bonus[index]!);
    }
  });

  return {
    receiverCapBySeason: receiver,
    senderDeadCapBySeason: nonZero([
      { season: disposition.leagueSeason, amount: currentDead },
      { season: disposition.leagueSeason + 1, amount: futureDead },
    ]),
  };
};

const amountIn = (xs: readonly SeasonAmount[], season: number): MoneyAmount =>
  xs.find((x) => x.season === season)?.amount ?? ZERO_MONEY;

/** Cap charge of one agreement in a season. */
export const agreementCapCharge = (
  rules: ContractRules,
  agreement: ContractAgreement,
  season: number,
): MoneyAmount => amountIn(capChargeBySeason(rules, agreement.terms), season);

/**
 * Everything an organization has committed against the cap in `season`: the charges of its
 * active agreements plus the dead cap of its terminations. Recomputed on every call.
 */
export const organizationCommitments = (
  rules: ContractRules,
  contracts: ContractsState,
  organizationId: EntityId,
  season: number,
): MoneyAmount =>
  sumMoney([
    ...contracts.agreements
      .filter(
        (a) => a.organizationId === organizationId && a.status === 'active',
      )
      .map((a) => agreementCapCharge(rules, a, season)),
    ...contracts.terminations
      .filter((t) => t.organizationId === organizationId)
      .map((t) => amountIn(t.deadCapBySeason, season)),
  ]);

export type CapPosition = {
  readonly season: number;
  readonly cap: MoneyAmount;
  readonly committed: MoneyAmount;
  /** Signed: negative means over the cap. */
  readonly space: number;
};

export const capPosition = (
  tx: TransactionRulesV1,
  contracts: ContractsState,
  organizationId: EntityId,
  season: number,
): CapPosition => {
  const cap = transactionSeasonRules(tx, season).salaryCap;
  const committed = organizationCommitments(
    tx.contracts,
    contracts,
    organizationId,
    season,
  );
  return { season, cap, committed, space: cap - committed };
};

export type CapViolation = {
  readonly season: number;
  readonly cap: MoneyAmount;
  readonly committed: MoneyAmount;
  readonly over: MoneyAmount;
};

/**
 * Seasons in which adding `additions` to an organization's commitments would exceed the cap.
 * Exactly at the cap is legal; one unit over is a violation. A season the ruleset does not
 * cover throws (`UnknownTransactionSeasonError`).
 */
export const capViolationsAfter = (
  tx: TransactionRulesV1,
  contracts: ContractsState,
  organizationId: EntityId,
  additions: readonly SeasonAmount[],
): readonly CapViolation[] => {
  const out: CapViolation[] = [];
  for (const add of additions) {
    const position = capPosition(tx, contracts, organizationId, add.season);
    const committed = addMoney(position.committed, add.amount);
    if (committed > position.cap)
      out.push({
        season: add.season,
        cap: position.cap,
        committed,
        over: moneyAmount(committed - position.cap),
      });
  }
  return out;
};
