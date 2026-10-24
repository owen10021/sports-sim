import {
  addMoney,
  moneyAmount,
  subtractMoney,
  sumMoney,
  type MoneyAmount,
} from './economy';
import { entityId, recordId, type EntityId, type RecordId } from './ids';
import type { PackageCSubstrateSeed } from './packageCSeedParse';

/**
 * Market & Contract domain: contract state (Package C). Authoritative contract agreements
 * and terminations. Cash schedules, cap charges and organization commitments are derived
 * from these by `contractMath` on demand and are never stored: there is no cached cap total
 * that could disagree with the contracts themselves.
 */

/** One contract year. `guaranteedBase` is the part of `baseSalary` owed even if released. */
export type ContractYearTerms = {
  readonly season: number;
  readonly baseSalary: MoneyAmount;
  readonly rosterBonus: MoneyAmount;
  readonly guaranteedBase: MoneyAmount;
};

/** Integer-money contract terms. `years` are contiguous seasons starting at `startSeason`. */
export type ContractTermsV1 = {
  readonly startSeason: number;
  readonly years: readonly ContractYearTerms[];
  readonly signingBonus: MoneyAmount;
  /**
   * Sourced bonus proration already paid before the simulated contract state begins.
   * It affects cap/dead-cap math but never future cash. Omitted for ordinary contracts.
   */
  readonly prepaidBonusProrationBySeason?: readonly SeasonAmount[];
};

export const CONTRACT_STATUSES = [
  'active',
  'terminated',
  'superseded',
] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export type ContractAgreement = {
  readonly id: RecordId;
  readonly playerId: EntityId;
  readonly organizationId: EntityId;
  readonly terms: ContractTermsV1;
  readonly signedAt: string;
  /** The accepted market offer this agreement came from, if any (seeded contracts have none). */
  readonly sourceOfferId: RecordId | null;
  /** The authorized proposal that executed it, if any (seeded contracts have none). */
  readonly sourceProposalId: RecordId | null;
  /** The agreement a waiver claim or trade assumed; this agreement carries its terms on. */
  readonly supersedesAgreementId: RecordId | null;
  readonly status: ContractStatus;
};

export const TERMINATION_REASONS = [
  'release',
  'waiver_unclaimed',
  'waiver_retained_bonus',
  'trade_retained_bonus',
  'extension_retained_bonus',
] as const;
export type TerminationReason = (typeof TERMINATION_REASONS)[number];

/** Cap or cash owed in one season; entries are sorted by season and never zero. */
export type SeasonAmount = {
  readonly season: number;
  readonly amount: MoneyAmount;
};

/**
 * The permanent record of an ended contract: the obligations that survive it. Dead cap
 * stays on the terminating organization's books in the listed seasons; `guaranteedCashDue`
 * is the guaranteed base salary still owed.
 */
export type ContractTermination = {
  readonly id: RecordId;
  readonly agreementId: RecordId;
  readonly organizationId: EntityId;
  readonly playerId: EntityId;
  readonly terminatedAt: string;
  readonly reason: TerminationReason;
  readonly capTreatment?: 'ordinary' | 'post_june_1_designated';
  readonly deadCapBySeason: readonly SeasonAmount[];
  readonly guaranteedCashDue: MoneyAmount;
};

export type OrganizationCapAdjustment = {
  readonly id: RecordId;
  readonly organizationId: EntityId;
  readonly season: number;
  readonly direction: 'credit' | 'debit';
  readonly amount: MoneyAmount;
  readonly reason: string;
  readonly sourceRecordId: RecordId;
};

export type ContractsState = {
  readonly agreements: readonly ContractAgreement[];
  readonly terminations: readonly ContractTermination[];
  /** Sourced club-specific cap changes; absent in frozen legacy worlds. */
  readonly capAdjustments?: readonly OrganizationCapAdjustment[];
};

export const emptyContractsState = (): ContractsState => ({
  agreements: [],
  terminations: [],
});

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Initial contracts from the seed's Package C block, in stable id order. */
export const seededContractsState = (
  sub: PackageCSubstrateSeed | undefined,
): ContractsState => {
  if (sub === undefined) return emptyContractsState();
  return {
    agreements: sub.contracts
      .map((c): ContractAgreement => ({
        id: recordId(c.id),
        playerId: entityId(c.playerId),
        organizationId: entityId(c.organizationId),
        terms: {
          startSeason: c.startSeason,
          signingBonus: moneyAmount(c.signingBonus),
          ...(c.prepaidBonusProrationBySeason === undefined
            ? {}
            : {
                prepaidBonusProrationBySeason:
                  c.prepaidBonusProrationBySeason.map((row) => ({
                    season: row.season,
                    amount: moneyAmount(row.amount),
                  })),
              }),
          years: c.years.map((y) => ({
            season: y.season,
            baseSalary: moneyAmount(y.baseSalary),
            rosterBonus: moneyAmount(y.rosterBonus),
            guaranteedBase: moneyAmount(y.guaranteedBase),
          })),
        },
        signedAt: c.signedAt,
        sourceOfferId: null,
        sourceProposalId: null,
        supersedesAgreementId: null,
        status: 'active',
      }))
      .sort((a, b) => byText(a.id, b.id)),
    terminations: [],
    ...(sub.organizationCapAdjustments === undefined
      ? {}
      : {
          capAdjustments: sub.organizationCapAdjustments
            .map((adjustment): OrganizationCapAdjustment => ({
              id: recordId(adjustment.id),
              organizationId: entityId(adjustment.organizationId),
              season: adjustment.season,
              direction: adjustment.direction,
              amount: moneyAmount(adjustment.amount),
              reason: adjustment.reason,
              sourceRecordId: recordId(adjustment.sourceRecordId),
            }))
            .sort((a, b) => byText(a.id, b.id)),
        }),
  };
};

/** League base cap after sourced club-specific credits and debits for one season. */
export const adjustedSalaryCap = (
  baseCap: MoneyAmount,
  contracts: Pick<ContractsState, 'capAdjustments'>,
  organizationId: EntityId,
  season: number,
): MoneyAmount => {
  const relevant = (contracts.capAdjustments ?? []).filter(
    (adjustment) =>
      adjustment.organizationId === organizationId &&
      adjustment.season === season,
  );
  const credits = sumMoney(
    relevant
      .filter((adjustment) => adjustment.direction === 'credit')
      .map((adjustment) => adjustment.amount),
  );
  const debits = sumMoney(
    relevant
      .filter((adjustment) => adjustment.direction === 'debit')
      .map((adjustment) => adjustment.amount),
  );
  return subtractMoney(addMoney(baseCap, credits), debits);
};

/** The active agreement binding a player to an organization, if any. */
export const activeAgreementFor = (
  contracts: Pick<ContractsState, 'agreements'>,
  playerId: EntityId,
  organizationId?: EntityId,
): ContractAgreement | undefined =>
  contracts.agreements.find(
    (a) =>
      a.playerId === playerId &&
      a.status === 'active' &&
      (organizationId === undefined || a.organizationId === organizationId),
  );
