import { adjustedSalaryCap, type ContractAgreement } from './contracts';
import {
  bonusProration,
  capPosition,
  organizationCommitments,
  releaseImpactAt,
  type CapPosition,
} from './contractMath';
import {
  MoneyError,
  ZERO_MONEY,
  addMoney,
  moneyAmount,
  sumMoney,
  transactionSeasonRules,
  type MoneyAmount,
  type Nfl2026PreseasonCapPolicy,
  type TransactionRulesV1,
} from './economy';
import type { EntityId, RecordId } from './ids';
import type { PlayerRecord } from './roster';
import { SimDate } from './simDate';
import type { FootballWorld } from './world';

export type NflCapRegime = 'offseason_top_51' | 'regular_season';

export type AgreementCapCommitmentBreakdown = {
  readonly agreementId: RecordId;
  readonly playerId: EntityId;
  readonly rank: number;
  readonly includedInTopContracts: boolean;
  readonly baseSalary: MoneyAmount;
  readonly rosterBonus: MoneyAmount;
  readonly signingBonusProration: MoneyAmount;
  readonly fullCharge: MoneyAmount;
  readonly paragraph5Threshold: MoneyAmount | null;
  readonly countedParagraph5: MoneyAmount;
  readonly excludedParagraph5: MoneyAmount;
  readonly countedNonParagraph5: MoneyAmount;
  readonly committed: MoneyAmount;
};

export type CapCommitmentBreakdown = {
  readonly logicalDate: string;
  readonly season: number;
  readonly regime: NflCapRegime;
  readonly agreements: readonly AgreementCapCommitmentBreakdown[];
  readonly contractCommitted: MoneyAmount;
  readonly deadCapCommitted: MoneyAmount;
  readonly committed: MoneyAmount;
};

type RankedAgreement = {
  readonly agreement: ContractAgreement;
  readonly player: PlayerRecord | undefined;
  readonly baseSalary: MoneyAmount;
  readonly rosterBonus: MoneyAmount;
  readonly signingBonusProration: MoneyAmount;
  readonly fullCharge: MoneyAmount;
};

const productionPolicy = (
  tx: TransactionRulesV1,
): Nfl2026PreseasonCapPolicy => {
  const policy = tx.contracts.capAccounting;
  if (
    policy?.version !== 'nfl_2026_signing_bonus_v1' ||
    policy.preseason === undefined
  ) {
    throw new MoneyError(
      'date-aware NFL preseason cap accounting requires the explicit 2026 preseason policy',
    );
  }
  return policy.preseason;
};

const seasonOf = (logicalDate: string): number => {
  if (!SimDate.isValidISO(logicalDate)) {
    throw new MoneyError(
      `cap accounting date must be YYYY-MM-DD, got ${logicalDate}`,
    );
  }
  const season = SimDate.parse(logicalDate).year;
  if (season !== 2026) {
    throw new MoneyError(
      `nfl_2026 preseason cap accounting only represents league season 2026, got ${season}`,
    );
  }
  return season;
};

const minimumSalary = (
  policy: Nfl2026PreseasonCapPolicy,
  creditedSeasons: number,
): MoneyAmount => {
  if (!Number.isSafeInteger(creditedSeasons) || creditedSeasons < 0) {
    throw new MoneyError(
      `credited seasons must be a non-negative safe integer, got ${String(creditedSeasons)}`,
    );
  }
  const tier = policy.minimumBaseSalaryByCreditedSeasons.find(
    (candidate) =>
      creditedSeasons >= candidate.minCreditedSeasons &&
      (candidate.maxCreditedSeasons === null ||
        creditedSeasons <= candidate.maxCreditedSeasons),
  );
  if (tier === undefined) {
    throw new MoneyError(
      `no 2026 minimum salary tier represents ${creditedSeasons} credited seasons`,
    );
  }
  return tier.amount;
};

const paragraph5ThresholdOutsideTop51 = (
  player: PlayerRecord | undefined,
  policy: Nfl2026PreseasonCapPolicy,
  season: number,
): MoneyAmount => {
  if (
    player?.creditedSeasons === undefined ||
    player.leagueEntry === undefined
  ) {
    throw new MoneyError(
      'outside-Top-51 accounting requires public credited-seasons and league-entry facts',
    );
  }
  if (
    player.leagueEntry.kind === 'undrafted' &&
    player.leagueEntry.entrySeason === season
  ) {
    if (player.creditedSeasons !== 0) {
      throw new MoneyError(
        'an undrafted rookie free agent must have zero prior credited seasons for 2026 Top-51 treatment',
      );
    }
    return minimumSalary(policy, 0);
  }
  const applicable = minimumSalary(policy, player.creditedSeasons);
  return addMoney(applicable, applicable);
};

const rankedAgreements = (
  world: FootballWorld,
  tx: TransactionRulesV1,
  organizationId: EntityId,
  season: number,
): readonly RankedAgreement[] => {
  const players = new Map(
    world.roster.players.map((player) => [player.personId, player]),
  );
  return world.contracts.agreements
    .filter(
      (agreement) =>
        agreement.organizationId === organizationId &&
        agreement.status === 'active',
    )
    .flatMap((agreement): RankedAgreement[] => {
      const index = agreement.terms.years.findIndex(
        (year) => year.season === season,
      );
      if (index < 0) return [];
      const year = agreement.terms.years[index]!;
      const signingBonusProration = bonusProration(
        tx.contracts,
        agreement.terms,
      )[index]!;
      return [
        {
          agreement,
          player: players.get(agreement.playerId),
          baseSalary: year.baseSalary,
          rosterBonus: year.rosterBonus,
          signingBonusProration,
          fullCharge: sumMoney([
            year.baseSalary,
            year.rosterBonus,
            signingBonusProration,
          ]),
        },
      ];
    })
    .sort((left, right) => {
      if (left.fullCharge !== right.fullCharge) {
        return right.fullCharge - left.fullCharge;
      }
      return left.agreement.id < right.agreement.id
        ? -1
        : left.agreement.id > right.agreement.id
          ? 1
          : 0;
    });
};

const amountAbove = (
  amount: MoneyAmount,
  threshold: MoneyAmount,
): MoneyAmount =>
  amount > threshold ? moneyAmount(amount - threshold) : ZERO_MONEY;

export const capCommitmentBreakdownAt = (
  world: FootballWorld,
  tx: TransactionRulesV1,
  organizationId: EntityId,
  logicalDate: string,
): CapCommitmentBreakdown => {
  const policy = productionPolicy(tx);
  const season = seasonOf(logicalDate);
  transactionSeasonRules(tx, season);
  const regime: NflCapRegime =
    logicalDate < policy.regularSeasonStart
      ? 'offseason_top_51'
      : 'regular_season';
  const ranked = rankedAgreements(world, tx, organizationId, season);
  const agreements = ranked.map(
    (candidate, index): AgreementCapCommitmentBreakdown => {
      const includedInTopContracts =
        regime === 'regular_season' || index < policy.offseasonTopContractCount;
      const countedNonParagraph5 = addMoney(
        candidate.rosterBonus,
        candidate.signingBonusProration,
      );
      const paragraph5Threshold = includedInTopContracts
        ? null
        : paragraph5ThresholdOutsideTop51(candidate.player, policy, season);
      const countedParagraph5 =
        paragraph5Threshold === null
          ? candidate.baseSalary
          : amountAbove(candidate.baseSalary, paragraph5Threshold);
      const excludedParagraph5 = moneyAmount(
        candidate.baseSalary - countedParagraph5,
      );
      return {
        agreementId: candidate.agreement.id,
        playerId: candidate.agreement.playerId,
        rank: index + 1,
        includedInTopContracts,
        baseSalary: candidate.baseSalary,
        rosterBonus: candidate.rosterBonus,
        signingBonusProration: candidate.signingBonusProration,
        fullCharge: candidate.fullCharge,
        paragraph5Threshold,
        countedParagraph5,
        excludedParagraph5,
        countedNonParagraph5,
        committed: addMoney(countedParagraph5, countedNonParagraph5),
      };
    },
  );
  const contractCommitted = sumMoney(
    agreements.map((agreement) => agreement.committed),
  );
  const deadCapCommitted = sumMoney(
    world.contracts.terminations
      .filter((termination) => termination.organizationId === organizationId)
      .map((termination) => {
        if (
          termination.capTreatment === 'post_june_1_designated' &&
          logicalDate <= `${season}-06-01`
        ) {
          const agreement = world.contracts.agreements.find(
            (candidate) => candidate.id === termination.agreementId,
          );
          if (agreement === undefined) {
            throw new MoneyError(
              `designated termination ${termination.id} is missing agreement ${termination.agreementId}`,
            );
          }
          return (
            releaseImpactAt(tx.contracts, agreement.terms, {
              logicalDate: termination.terminatedAt,
              leagueSeason: season,
            }).deadCapBySeason.find((row) => row.season === season)?.amount ??
            ZERO_MONEY
          );
        }
        return (
          termination.deadCapBySeason.find((row) => row.season === season)
            ?.amount ?? ZERO_MONEY
        );
      }),
  );
  return {
    logicalDate,
    season,
    regime,
    agreements,
    contractCommitted,
    deadCapCommitted,
    committed: addMoney(contractCommitted, deadCapCommitted),
  };
};

export const capPositionAt = (
  world: FootballWorld,
  tx: TransactionRulesV1,
  organizationId: EntityId,
  logicalDate: string,
): CapPosition => {
  const season = seasonOf(logicalDate);
  productionPolicy(tx);
  requireExplicitClubCapAdjustments(world);
  const baseCap = transactionSeasonRules(tx, season).salaryCap;
  const cap = adjustedSalaryCap(
    baseCap,
    world.contracts,
    organizationId,
    season,
  );
  const committed = capCommitmentBreakdownAt(
    world,
    tx,
    organizationId,
    logicalDate,
  ).committed;
  return { season, cap, committed, space: cap - committed };
};

/** True only when the ruleset has explicitly opted into the production 2026 preseason model. */
export const usesNfl2026PreseasonCap = (tx: TransactionRulesV1): boolean =>
  tx.contracts.capAccounting?.version === 'nfl_2026_signing_bonus_v1' &&
  tx.contracts.capAccounting.preseason !== undefined;

const requireExplicitClubCapAdjustments = (world: FootballWorld): void => {
  if (world.contracts.capAdjustments === undefined) {
    throw new MoneyError(
      'nfl_2026 preseason cap accounting requires explicit organization cap adjustments, including an empty ledger',
    );
  }
};

/**
 * Shared selector for transaction/read paths that need one season's cap position as of a
 * logical date. Legacy rules preserve `capPosition` exactly. Under the production policy,
 * the current 2026 season uses date-aware Top-51/full-roster accounting while future declared
 * seasons use full contract commitments with the organization's sourced cap adjustments.
 */
export const capPositionForSeasonAt = (
  world: FootballWorld,
  tx: TransactionRulesV1,
  organizationId: EntityId,
  logicalDate: string,
  season: number,
): CapPosition => {
  if (!usesNfl2026PreseasonCap(tx)) {
    return capPosition(tx, world.contracts, organizationId, season);
  }

  if (!SimDate.isValidISO(logicalDate)) {
    throw new MoneyError(
      `cap accounting date must be YYYY-MM-DD, got ${logicalDate}`,
    );
  }
  const currentSeason = SimDate.parse(logicalDate).year;
  if (currentSeason !== 2026) {
    throw new MoneyError(
      `nfl_2026 preseason cap accounting only represents league season 2026, got ${currentSeason}`,
    );
  }
  requireExplicitClubCapAdjustments(world);
  if (season === currentSeason) {
    return capPositionAt(world, tx, organizationId, logicalDate);
  }

  const baseCap = transactionSeasonRules(tx, season).salaryCap;
  const cap = adjustedSalaryCap(
    baseCap,
    world.contracts,
    organizationId,
    season,
  );
  const committed = organizationCommitments(
    tx.contracts,
    world.contracts,
    organizationId,
    season,
  );
  return { season, cap, committed, space: cap - committed };
};
