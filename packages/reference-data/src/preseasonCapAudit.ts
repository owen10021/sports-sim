import { hashCanonical, type TransactionRulesV1 } from '@sport-sim/sim-core';
import {
  auditReferenceContracts,
  type AuditableReferenceContractV1,
  type ContractRepresentabilityBatchReport,
  type ContractRepresentabilityReasonCode,
} from './contractAudit';
import { hashReferenceSnapshot } from './canonicalSnapshot';
import type { ReferenceSnapshotV1, ReferenceSourceFactV1 } from './types';

export type PreseasonCapReadinessBlockerCode =
  | 'player_credited_seasons_missing'
  | 'player_accrued_seasons_missing'
  | 'player_league_entry_missing'
  | 'club_cap_adjustments_missing'
  | 'cap_adjustment_unsupported'
  | 'contract_audit_missing'
  | 'contract_audit_snapshot_mismatch'
  | 'contract_salary_cap_treatment_missing'
  | ContractRepresentabilityReasonCode;

export type PreseasonCapReadinessBlocker = {
  readonly code: PreseasonCapReadinessBlockerCode;
  readonly subjectKind: 'player' | 'club' | 'contract';
  readonly subjectId: string;
  readonly detail: string;
  readonly sourceIds: readonly string[];
};

export type PreseasonCapReadinessReport = {
  readonly inputChecksum: string;
  readonly blockers: readonly PreseasonCapReadinessBlocker[];
  readonly contractReport: ContractRepresentabilityBatchReport;
  readonly productionSeedBlocked: boolean;
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const sourceIdsOf = <T>(
  fact: ReferenceSourceFactV1<T> | undefined,
): readonly string[] =>
  fact === undefined ? [] : [...new Set(fact.sourceIds)].sort(compareText);

const blockerOrder = (
  left: PreseasonCapReadinessBlocker,
  right: PreseasonCapReadinessBlocker,
): number =>
  compareText(left.subjectKind, right.subjectKind) ||
  compareText(left.subjectId, right.subjectId) ||
  compareText(left.code, right.code) ||
  compareText(left.detail, right.detail);

/**
 * Fail-closed gate between acquired 2026 reference data and production world compilation.
 * It proves the public inputs needed by Top-51, waiver eligibility and club-adjusted cap math
 * exist with provenance, then folds the independent contract representability audit into one
 * deterministic readiness report. It never invents a missing CBA fact.
 */
export const auditPreseasonCapReadiness = (
  snapshot: ReferenceSnapshotV1,
  auditableContracts: readonly AuditableReferenceContractV1[],
  transactionRules: TransactionRulesV1,
): PreseasonCapReadinessReport => {
  const blockers: PreseasonCapReadinessBlocker[] = [];
  const add = (blocker: PreseasonCapReadinessBlocker): void => {
    blockers.push(blocker);
  };

  for (const player of snapshot.players) {
    if (
      player.creditedSeasons === undefined ||
      player.creditedSeasons.sourceIds.length === 0
    ) {
      add({
        code: 'player_credited_seasons_missing',
        subjectKind: 'player',
        subjectId: player.referencePlayerId,
        detail:
          'production Top-51/waiver logic requires a sourced credited-seasons fact',
        sourceIds: sourceIdsOf(player.creditedSeasons),
      });
    }
    if (
      player.accruedSeasons === undefined ||
      player.accruedSeasons.sourceIds.length === 0
    ) {
      add({
        code: 'player_accrued_seasons_missing',
        subjectKind: 'player',
        subjectId: player.referencePlayerId,
        detail:
          'production player service state requires a sourced accrued-seasons fact',
        sourceIds: sourceIdsOf(player.accruedSeasons),
      });
    }
    if (
      player.leagueEntry === undefined ||
      player.leagueEntry.sourceIds.length === 0
    ) {
      add({
        code: 'player_league_entry_missing',
        subjectKind: 'player',
        subjectId: player.referencePlayerId,
        detail:
          'outside-Top-51 Paragraph 5 treatment requires sourced league-entry origin',
        sourceIds: sourceIdsOf(player.leagueEntry),
      });
    }
  }

  for (const club of snapshot.clubs) {
    const fact = club.capAdjustments;
    if (fact === undefined || fact.sourceIds.length === 0) {
      add({
        code: 'club_cap_adjustments_missing',
        subjectKind: 'club',
        subjectId: club.referenceClubId,
        detail:
          'production cap requires a sourced 2026 adjustment statement, including sourced empty lists',
        sourceIds: sourceIdsOf(fact),
      });
      continue;
    }
    for (const adjustment of fact.value) {
      if (adjustment.season !== 2026 || adjustment.kind === 'other') {
        add({
          code: 'cap_adjustment_unsupported',
          subjectKind: 'club',
          subjectId: club.referenceClubId,
          detail: `adjustment ${adjustment.adjustmentId} (${adjustment.kind}, season ${adjustment.season}) cannot be mapped exactly to the 2026 club-cap model`,
          sourceIds: sourceIdsOf(fact),
        });
      }
    }
  }

  const auditById = new Map(
    auditableContracts.map((contract) => [
      contract.referenceContractId,
      contract,
    ]),
  );
  const matchedContracts: AuditableReferenceContractV1[] = [];
  for (const contract of snapshot.contracts) {
    const auditable = auditById.get(contract.referenceContractId);
    if (auditable === undefined) {
      add({
        code: 'contract_audit_missing',
        subjectKind: 'contract',
        subjectId: contract.referenceContractId,
        detail:
          'production seed requires audited public economic/cap treatment for every active contract',
        sourceIds: [],
      });
      continue;
    }
    const { auditDetails: _auditDetails, ...auditedSnapshotContract } =
      auditable;
    void _auditDetails;
    if (hashCanonical(auditedSnapshotContract) !== hashCanonical(contract)) {
      add({
        code: 'contract_audit_snapshot_mismatch',
        subjectKind: 'contract',
        subjectId: contract.referenceContractId,
        detail:
          'audited contract economics do not exactly match the normalized snapshot contract',
        sourceIds: [],
      });
      continue;
    }
    matchedContracts.push(auditable);
    const treatment = auditable.auditDetails.salaryCapTreatment;
    if (treatment === undefined || treatment.sourceIds.length === 0) {
      add({
        code: 'contract_salary_cap_treatment_missing',
        subjectKind: 'contract',
        subjectId: contract.referenceContractId,
        detail:
          'production seed requires a sourced standard/benefit salary-cap treatment classification',
        sourceIds: sourceIdsOf(treatment),
      });
    }
  }

  const contractReport = auditReferenceContracts(
    matchedContracts,
    transactionRules,
  );
  for (const result of contractReport.results) {
    if (result.status !== 'not_representable') continue;
    for (const reason of result.reasons) {
      add({
        code: reason.code,
        subjectKind: 'contract',
        subjectId: result.referenceContractId,
        detail: reason.detail,
        sourceIds: [...reason.sourceIds].sort(compareText),
      });
    }
  }

  const orderedBlockers = blockers.sort(blockerOrder);
  const sortedContracts = [...auditableContracts].sort((a, b) =>
    compareText(a.referenceContractId, b.referenceContractId),
  );
  const inputChecksum = hashCanonical({
    snapshotHash: hashReferenceSnapshot(snapshot),
    contractAuditInputs: sortedContracts,
  });

  return {
    inputChecksum,
    blockers: orderedBlockers,
    contractReport,
    productionSeedBlocked: orderedBlockers.length > 0,
  };
};
