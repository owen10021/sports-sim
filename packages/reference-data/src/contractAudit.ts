import {
  contractTermsProblems,
  moneyAmount,
  type ContractTermsV1,
  type TransactionRulesV1,
} from '@sport-sim/sim-core';
import {
  PRESEASON_REFERENCE_CUTOFF,
  type ReferenceContractV1,
  type ReferenceSeasonAmountV1,
  type ReferenceSourceFactV1,
} from './types';

export const REFERENCE_CONTRACT_STRUCTURAL_TERM_KINDS = [
  'option_year',
  'void_year',
  'incentive',
  'option_bonus',
  'workout_bonus',
  'per_game_bonus',
  'guaranteed_roster_bonus',
] as const;

export type ReferenceContractStructuralTermKind =
  (typeof REFERENCE_CONTRACT_STRUCTURAL_TERM_KINDS)[number];

export type ReferenceContractStructuralTerm = {
  readonly kind: ReferenceContractStructuralTermKind;
  readonly season: number | null;
  readonly amount?: number;
  readonly sourceIds: readonly string[];
};

export type ReferenceContractAuditCompleteness =
  'complete_public_economic_terms' | 'partial_public_economic_terms';

export type ReferenceSalaryCapTreatment =
  'standard' | 'veteran_salary_benefit' | 'four_year_qualifying_contract';

export type ReferenceContractAuditDetailsV1 = {
  /** Exact original signing date required by the production world seed adapter. */
  readonly signedAt?: ReferenceSourceFactV1<string>;
  readonly rosterBonusBySeason: ReferenceSourceFactV1<
    readonly ReferenceSeasonAmountV1[]
  >;
  readonly guaranteedBaseBySeason?: ReferenceSourceFactV1<
    readonly ReferenceSeasonAmountV1[]
  >;
  /**
   * Current/future bonus proration that was paid before the reference cutoff. The source must
   * cover every remaining contract season exactly once; this is cap/dead-cap evidence, not
   * future cash.
   */
  readonly prepaidBonusProrationBySeason?: ReferenceSourceFactV1<
    readonly ReferenceSeasonAmountV1[]
  >;
  /**
   * Meaning of the source's aggregate `guaranteedAmount`. Established contract sources often
   * report total guarantees including signing bonus, while some fields are base-salary-only.
   * Mixed/unknown guarantees fail closed instead of being guessed into guaranteed base.
   */
  readonly aggregateGuaranteeScope:
    'base_salary_only' | 'total_guaranteed_cash' | 'mixed_or_unknown';
  /** Publicly sourced NFL salary-cap treatment; production readiness requires this fact. */
  readonly salaryCapTreatment?: ReferenceSourceFactV1<ReferenceSalaryCapTreatment>;
  readonly structuralTerms: readonly ReferenceContractStructuralTerm[];
  readonly completeness: ReferenceContractAuditCompleteness;
};

export type AuditableReferenceContractV1 = ReferenceContractV1 & {
  readonly auditDetails: ReferenceContractAuditDetailsV1;
};

export type ContractRepresentabilityStatus =
  'exact' | 'documented_transform' | 'not_representable';

export type ContractRepresentabilityReasonCode =
  | 'economic_detail_incomplete'
  | 'base_salary_schedule_incomplete'
  | 'base_salary_schedule_duplicate_season'
  | 'roster_bonus_schedule_duplicate_season'
  | 'guaranteed_base_schedule_duplicate_season'
  | 'prepaid_bonus_proration_schedule_duplicate_season'
  | 'prepaid_bonus_proration_schedule_incomplete'
  | 'guarantee_total_mismatch'
  | 'guaranteed_base_exceeds_base_salary'
  | 'aggregate_guarantee_scope_unknown'
  | 'aggregate_guarantee_allocation_unknown'
  | 'aggregate_guarantee_exceeds_base_salary'
  | 'signing_bonus_acceleration_timing_unsupported'
  | 'future_guarantee_acceleration_timing_unsupported'
  | 'future_guarantee_release_treatment_mismatch'
  | 'option_year_unsupported'
  | 'void_year_unsupported'
  | 'incentive_unsupported'
  | 'option_bonus_unsupported'
  | 'workout_bonus_unsupported'
  | 'per_game_bonus_unsupported'
  | 'guaranteed_roster_bonus_unsupported'
  | 'veteran_salary_benefit_unsupported'
  | 'sim_contract_terms_illegal';

export type ContractRepresentabilityReason = {
  readonly code: ContractRepresentabilityReasonCode;
  readonly detail: string;
  readonly sourceIds: readonly string[];
};

export type ContractRepresentabilityTransform = {
  readonly code:
    | 'aggregate_guarantee_to_single_season_base_guarantee'
    | 'historical_paid_bonus_proration_to_prepaid_schedule'
    | 'fixed_noncore_bonus_to_roster_bonus'
    | 'future_guarantee_to_nominal_guaranteed_base';
  readonly detail: string;
  readonly preserves: readonly ['cash', 'cap', 'release', 'trade'];
  readonly sourceIds: readonly string[];
};

export type ContractRepresentabilityResult = {
  readonly referenceContractId: string;
  readonly status: ContractRepresentabilityStatus;
  readonly reasons: readonly ContractRepresentabilityReason[];
  readonly transforms: readonly ContractRepresentabilityTransform[];
  readonly simTerms?: ContractTermsV1;
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const uniqueSorted = (values: readonly string[]): readonly string[] =>
  [...new Set(values)].sort(compareText);

const allContractSourceIds = (
  contract: AuditableReferenceContractV1,
): readonly string[] =>
  uniqueSorted([
    ...contract.startSeason.sourceIds,
    ...contract.endSeason.sourceIds,
    ...contract.baseSalaryBySeason.sourceIds,
    ...contract.signingBonus.sourceIds,
    ...contract.guaranteedAmount.sourceIds,
    ...contract.auditDetails.rosterBonusBySeason.sourceIds,
    ...(contract.auditDetails.signedAt?.sourceIds ?? []),
    ...(contract.auditDetails.guaranteedBaseBySeason?.sourceIds ?? []),
    ...(contract.auditDetails.prepaidBonusProrationBySeason?.sourceIds ?? []),
    ...(contract.auditDetails.salaryCapTreatment?.sourceIds ?? []),
    ...contract.auditDetails.structuralTerms.flatMap((term) => term.sourceIds),
  ]);

const scheduleMap = (
  schedule: readonly ReferenceSeasonAmountV1[],
  duplicateCode:
    | 'base_salary_schedule_duplicate_season'
    | 'roster_bonus_schedule_duplicate_season'
    | 'guaranteed_base_schedule_duplicate_season'
    | 'prepaid_bonus_proration_schedule_duplicate_season',
  sourceIds: readonly string[],
): {
  readonly bySeason: ReadonlyMap<number, number>;
  readonly reasons: readonly ContractRepresentabilityReason[];
} => {
  const bySeason = new Map<number, number>();
  const reasons: ContractRepresentabilityReason[] = [];
  for (const row of schedule) {
    if (bySeason.has(row.season)) {
      reasons.push({
        code: duplicateCode,
        detail: `season ${row.season} appears more than once`,
        sourceIds,
      });
      continue;
    }
    bySeason.set(row.season, row.amount);
  }
  return { bySeason, reasons };
};

const unsupportedReasonCode = (
  kind: ReferenceContractStructuralTermKind,
): ContractRepresentabilityReasonCode => `${kind}_unsupported`;

const sumSchedule = (schedule: ReadonlyMap<number, number>): number =>
  [...schedule.values()].reduce((sum, amount) => sum + amount, 0);

/**
 * Classifies whether one acquired public contract can be represented without changing its
 * management consequences. This audit is deliberately fail-closed: unsupported semantics and
 * incomplete economic detail never become a lossy production contract by convenience.
 */
export const auditContractRepresentability = (
  referenceContract: AuditableReferenceContractV1,
  transactionRules: TransactionRulesV1,
): ContractRepresentabilityResult => {
  const sourceIds = allContractSourceIds(referenceContract);
  const reasons: ContractRepresentabilityReason[] = [];
  const transforms: ContractRepresentabilityTransform[] = [];
  const details = referenceContract.auditDetails;

  if (details.completeness !== 'complete_public_economic_terms') {
    reasons.push({
      code: 'economic_detail_incomplete',
      detail:
        'public economic terms are not complete enough to prove consequence parity',
      sourceIds,
    });
  }

  if (
    details.salaryCapTreatment !== undefined &&
    details.salaryCapTreatment.value !== 'standard'
  ) {
    reasons.push({
      code: 'veteran_salary_benefit_unsupported',
      detail: `${details.salaryCapTreatment.value} has no authoritative cap-charge representation in the current contract model`,
      sourceIds: uniqueSorted(details.salaryCapTreatment.sourceIds),
    });
  }

  const simplifiedFixedBonusBySeason = new Map<number, number>();
  for (const term of details.structuralTerms) {
    const isSimplifiableFixedBonus =
      (term.kind === 'workout_bonus' || term.kind === 'per_game_bonus') &&
      term.season !== null &&
      term.amount !== undefined &&
      Number.isFinite(term.amount) &&
      term.amount >= 0 &&
      referenceContract.baseSalaryBySeason.value.some(
        (row) => row.season === term.season,
      );
    if (isSimplifiableFixedBonus) {
      simplifiedFixedBonusBySeason.set(
        term.season!,
        (simplifiedFixedBonusBySeason.get(term.season!) ?? 0) + term.amount!,
      );
      transforms.push({
        code: 'fixed_noncore_bonus_to_roster_bonus',
        detail: `${term.kind} is represented as a fixed season roster bonus so the player-facing contract stays Madden-clear while retaining its sourced cash/cap amount`,
        preserves: ['cash', 'cap', 'release', 'trade'],
        sourceIds: uniqueSorted(term.sourceIds),
      });
      continue;
    }
    reasons.push({
      code: unsupportedReasonCode(term.kind),
      detail: `${term.kind} has no authoritative equivalent in ContractTermsV1`,
      sourceIds: uniqueSorted(term.sourceIds),
    });
  }

  const base = scheduleMap(
    referenceContract.baseSalaryBySeason.value,
    'base_salary_schedule_duplicate_season',
    referenceContract.baseSalaryBySeason.sourceIds,
  );
  const roster = scheduleMap(
    details.rosterBonusBySeason.value,
    'roster_bonus_schedule_duplicate_season',
    details.rosterBonusBySeason.sourceIds,
  );
  reasons.push(...base.reasons, ...roster.reasons);

  const startSeason = referenceContract.startSeason.value;
  const endSeason = referenceContract.endSeason.value;
  const expectedSeasons = Array.from(
    { length: Math.max(0, endSeason - startSeason + 1) },
    (_, index) => startSeason + index,
  );
  if (
    expectedSeasons.length === 0 ||
    expectedSeasons.some((season) => !base.bySeason.has(season)) ||
    [...base.bySeason.keys()].some(
      (season) => season < startSeason || season > endSeason,
    )
  ) {
    reasons.push({
      code: 'base_salary_schedule_incomplete',
      detail: `base salary must cover every contract season ${startSeason}..${endSeason} exactly once`,
      sourceIds: uniqueSorted(referenceContract.baseSalaryBySeason.sourceIds),
    });
  }

  const cutoffSeason = Number(PRESEASON_REFERENCE_CUTOFF.slice(0, 4));
  const prepaidFact = details.prepaidBonusProrationBySeason;
  let prepaidBonusProrationBySeason:
    readonly ReferenceSeasonAmountV1[] | undefined;
  let usesPrepaidProration = false;
  if (prepaidFact !== undefined) {
    const prepaid = scheduleMap(
      prepaidFact.value,
      'prepaid_bonus_proration_schedule_duplicate_season',
      prepaidFact.sourceIds,
    );
    reasons.push(...prepaid.reasons);
    const remainingSeasons = expectedSeasons.filter(
      (season) => season >= cutoffSeason,
    );
    const suppliedSeasons = [...prepaid.bySeason.keys()];
    const complete =
      remainingSeasons.length > 0 &&
      remainingSeasons.every((season) => prepaid.bySeason.has(season)) &&
      suppliedSeasons.every(
        (season) =>
          season >= cutoffSeason &&
          season >= startSeason &&
          season <= endSeason,
      );
    if (!complete) {
      reasons.push({
        code: 'prepaid_bonus_proration_schedule_incomplete',
        detail: `prepaid bonus proration must cover every remaining contract season ${Math.max(startSeason, cutoffSeason)}..${endSeason} exactly once and no other seasons`,
        sourceIds: uniqueSorted(prepaidFact.sourceIds),
      });
    } else if (prepaid.reasons.length === 0) {
      prepaidBonusProrationBySeason = remainingSeasons.map((season) => ({
        season,
        amount: prepaid.bySeason.get(season)!,
      }));
      usesPrepaidProration = true;
      transforms.push({
        code: 'historical_paid_bonus_proration_to_prepaid_schedule',
        detail:
          'sourced current/future bonus proration is already paid cash and is carried only as remaining cap/dead-cap proration',
        preserves: ['cash', 'cap', 'release', 'trade'],
        sourceIds: uniqueSorted([
          ...prepaidFact.sourceIds,
          ...referenceContract.signingBonus.sourceIds,
        ]),
      });
    }
  }

  const signingBonus = referenceContract.signingBonus.value;
  const guaranteeSourceIds = uniqueSorted([
    ...referenceContract.guaranteedAmount.sourceIds,
    ...(details.aggregateGuaranteeScope === 'total_guaranteed_cash'
      ? referenceContract.signingBonus.sourceIds
      : []),
  ]);
  let aggregateGuaranteedBase: number | null;
  if (details.aggregateGuaranteeScope === 'base_salary_only') {
    aggregateGuaranteedBase = referenceContract.guaranteedAmount.value;
  } else if (details.aggregateGuaranteeScope === 'total_guaranteed_cash') {
    if (referenceContract.guaranteedAmount.value < signingBonus) {
      aggregateGuaranteedBase = null;
      reasons.push({
        code: 'guarantee_total_mismatch',
        detail: `total guarantees ${referenceContract.guaranteedAmount.value} are below signing bonus ${signingBonus}`,
        sourceIds: guaranteeSourceIds,
      });
    } else {
      aggregateGuaranteedBase =
        referenceContract.guaranteedAmount.value - signingBonus;
    }
  } else if (
    referenceContract.guaranteedAmount.value === 0 &&
    signingBonus === 0
  ) {
    aggregateGuaranteedBase = 0;
  } else {
    aggregateGuaranteedBase = null;
    reasons.push({
      code: 'aggregate_guarantee_scope_unknown',
      detail:
        'aggregate guarantee mixes or does not identify signing-bonus versus base-salary guarantees',
      sourceIds: guaranteeSourceIds,
    });
  }

  let guaranteedBySeason: ReadonlyMap<number, number>;
  if (details.guaranteedBaseBySeason !== undefined) {
    const guaranteed = scheduleMap(
      details.guaranteedBaseBySeason.value,
      'guaranteed_base_schedule_duplicate_season',
      details.guaranteedBaseBySeason.sourceIds,
    );
    reasons.push(...guaranteed.reasons);
    guaranteedBySeason = guaranteed.bySeason;

    if (
      aggregateGuaranteedBase !== null &&
      sumSchedule(guaranteedBySeason) !== aggregateGuaranteedBase
    ) {
      reasons.push({
        code: 'guarantee_total_mismatch',
        detail: `scheduled guaranteed base ${sumSchedule(guaranteedBySeason)} does not equal derived guaranteed-base aggregate ${aggregateGuaranteedBase}`,
        sourceIds: uniqueSorted([
          ...details.guaranteedBaseBySeason.sourceIds,
          ...guaranteeSourceIds,
        ]),
      });
    }
  } else if (aggregateGuaranteedBase === null) {
    guaranteedBySeason = new Map();
  } else if (aggregateGuaranteedBase === 0) {
    guaranteedBySeason = new Map();
  } else if (expectedSeasons.length !== 1) {
    guaranteedBySeason = new Map();
    reasons.push({
      code: 'aggregate_guarantee_allocation_unknown',
      detail: 'multi-year guaranteed base has no sourced per-season allocation',
      sourceIds: guaranteeSourceIds,
    });
  } else {
    const onlySeason = expectedSeasons[0]!;
    const baseSalary = base.bySeason.get(onlySeason) ?? 0;
    if (aggregateGuaranteedBase > baseSalary) {
      guaranteedBySeason = new Map();
      reasons.push({
        code: 'aggregate_guarantee_exceeds_base_salary',
        detail: `derived guaranteed base ${aggregateGuaranteedBase} exceeds season ${onlySeason} base salary ${baseSalary}`,
        sourceIds: guaranteeSourceIds,
      });
    } else {
      guaranteedBySeason = new Map([[onlySeason, aggregateGuaranteedBase]]);
      transforms.push({
        code: 'aggregate_guarantee_to_single_season_base_guarantee',
        detail:
          'one-year aggregate guaranteed base has exactly one possible per-season allocation after accounting for signing bonus',
        preserves: ['cash', 'cap', 'release', 'trade'],
        sourceIds: guaranteeSourceIds,
      });
    }
  }

  for (const [season, guaranteed] of guaranteedBySeason) {
    const baseSalary = base.bySeason.get(season) ?? 0;
    if (guaranteed > baseSalary) {
      reasons.push({
        code: 'guaranteed_base_exceeds_base_salary',
        detail: `season ${season} guaranteed base ${guaranteed} exceeds base salary ${baseSalary}`,
        sourceIds:
          details.guaranteedBaseBySeason?.sourceIds ??
          referenceContract.guaranteedAmount.sourceIds,
      });
    }
  }

  if (
    signingBonus > 0 &&
    !usesPrepaidProration &&
    expectedSeasons.some((season) => season > cutoffSeason) &&
    transactionRules.contracts.capAccounting?.version !==
      'nfl_2026_signing_bonus_v1'
  ) {
    reasons.push({
      code: 'signing_bonus_acceleration_timing_unsupported',
      detail:
        'the active ruleset has no date-aware NFL pre/post-June-1 acceleration policy for future unamortized signing bonus',
      sourceIds: uniqueSorted(referenceContract.signingBonus.sourceIds),
    });
  }

  const hasFutureGuaranteedBase = [...guaranteedBySeason].some(
    ([season, guaranteed]) => season > cutoffSeason && guaranteed > 0,
  );
  if (hasFutureGuaranteedBase) {
    if (
      transactionRules.contracts.capAccounting?.version ===
      'nfl_2026_signing_bonus_v1'
    ) {
      transforms.push({
        code: 'future_guarantee_to_nominal_guaranteed_base',
        detail:
          'sourced future guaranteed base is carried in nominal dollars so release cash/dead-cap consequences stay clear without exposing CBA present-value accounting',
        preserves: ['cash', 'cap', 'release', 'trade'],
        sourceIds:
          details.guaranteedBaseBySeason?.sourceIds ?? guaranteeSourceIds,
      });
    } else {
      reasons.push({
        code: 'future_guarantee_acceleration_timing_unsupported',
        detail:
          'future guaranteed salary requires the production date-aware cap policy',
        sourceIds:
          details.guaranteedBaseBySeason?.sourceIds ?? guaranteeSourceIds,
      });
    }
  }
  if (
    hasFutureGuaranteedBase &&
    !transactionRules.contracts.guaranteedFutureBaseOnRelease
  ) {
    reasons.push({
      code: 'future_guarantee_release_treatment_mismatch',
      detail:
        'ruleset would erase guaranteed future base on an early release instead of preserving the obligation',
      sourceIds:
        details.guaranteedBaseBySeason?.sourceIds ?? guaranteeSourceIds,
    });
  }

  const candidateTerms: ContractTermsV1 = {
    startSeason,
    signingBonus: moneyAmount(usesPrepaidProration ? 0 : signingBonus),
    ...(prepaidBonusProrationBySeason === undefined
      ? {}
      : {
          prepaidBonusProrationBySeason: prepaidBonusProrationBySeason.map(
            (row) => ({
              season: row.season,
              amount: moneyAmount(row.amount),
            }),
          ),
        }),
    years: expectedSeasons.map((season) => ({
      season,
      baseSalary: moneyAmount(base.bySeason.get(season) ?? 0),
      rosterBonus: moneyAmount(
        (roster.bySeason.get(season) ?? 0) +
          (simplifiedFixedBonusBySeason.get(season) ?? 0),
      ),
      guaranteedBase: moneyAmount(guaranteedBySeason.get(season) ?? 0),
    })),
  };

  for (const problem of contractTermsProblems(
    transactionRules,
    candidateTerms,
  )) {
    reasons.push({
      code: 'sim_contract_terms_illegal',
      detail: problem,
      sourceIds,
    });
  }

  if (reasons.length > 0) {
    return {
      referenceContractId: referenceContract.referenceContractId,
      status: 'not_representable',
      reasons,
      transforms,
    };
  }

  return {
    referenceContractId: referenceContract.referenceContractId,
    status: transforms.length === 0 ? 'exact' : 'documented_transform',
    reasons: [],
    transforms,
    simTerms: candidateTerms,
  };
};

export type ContractRepresentabilityBatchSummary = {
  readonly total: number;
  readonly exact: number;
  readonly documentedTransform: number;
  readonly notRepresentable: number;
};

export type ContractRepresentabilityBatchReport = {
  readonly summary: ContractRepresentabilityBatchSummary;
  readonly results: readonly ContractRepresentabilityResult[];
  readonly blockingReasonCodes: readonly ContractRepresentabilityReasonCode[];
  readonly productionSeedBlocked: boolean;
};

/**
 * Runs the same audit over every acquired contract. Results are stable by reference contract
 * id, and any unsupported management consequence blocks production seeding until resolved.
 */
export const auditReferenceContracts = (
  referenceContracts: readonly AuditableReferenceContractV1[],
  transactionRules: TransactionRulesV1,
): ContractRepresentabilityBatchReport => {
  const ids = new Set<string>();
  for (const contract of referenceContracts) {
    if (ids.has(contract.referenceContractId)) {
      throw new TypeError(
        `duplicate reference contract id: ${contract.referenceContractId}`,
      );
    }
    ids.add(contract.referenceContractId);
  }

  const results = referenceContracts
    .map((contract) =>
      auditContractRepresentability(contract, transactionRules),
    )
    .sort((a, b) => compareText(a.referenceContractId, b.referenceContractId));

  const summary: ContractRepresentabilityBatchSummary = {
    total: results.length,
    exact: results.filter((result) => result.status === 'exact').length,
    documentedTransform: results.filter(
      (result) => result.status === 'documented_transform',
    ).length,
    notRepresentable: results.filter(
      (result) => result.status === 'not_representable',
    ).length,
  };
  const blockingReasonCodes = uniqueSorted(
    results
      .filter((result) => result.status === 'not_representable')
      .flatMap((result) => result.reasons.map((reason) => reason.code)),
  ) as readonly ContractRepresentabilityReasonCode[];

  return {
    summary,
    results,
    blockingReasonCodes,
    productionSeedBlocked: summary.notRepresentable > 0,
  };
};
