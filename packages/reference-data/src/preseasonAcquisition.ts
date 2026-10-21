import type { HistoricalMembership } from './transactionReplay';
import {
  reverseMembershipFromAnchor,
  type ReverseMembershipEndpoint,
  type ReverseMembershipState,
  type ReverseMembershipTransaction,
} from './reverseTransactionReplay';
import {
  parseRosterTransactionClause,
  splitRosterTransactionDescription,
  type ParsedTransactionEndpoint,
} from './transactionDescriptionAdapter';
import type { ReferenceMembershipStatus } from './types';

export type FrozenRosterAnchorV1 = {
  readonly sourceId: string;
  readonly effectiveAt: string;
  readonly players: readonly {
    readonly referencePlayerId: string;
    readonly referenceClubId: string;
    readonly membershipStatus: string | null;
  }[];
};

export type FrozenDatedTransactionsV1 = {
  readonly records: readonly {
    readonly transactionRecordId: string;
    readonly effectiveAt: string;
    readonly referenceClubId: string;
    readonly description: string;
    readonly sourceOrder: number;
  }[];
};

export type TransactionIdentityReviewV1 = {
  readonly cutoff: string;
  readonly anchorBoundary: {
    readonly anchorAsOf: string;
    readonly reverseThroughDate: string;
    readonly excludedDate: string;
  };
  readonly resolutions: readonly {
    readonly transactionRecordId: string;
    readonly participantIndex: number;
    readonly rawName: string;
    readonly rawPosition: string;
    readonly referencePlayerId: string;
  }[];
};

export type CutoffMembershipRecoveryV1 = {
  /** Raw JSON version; validated as exactly 1 before use. */
  readonly version: number;
  readonly cutoff: string;
  readonly sources: readonly {
    readonly sourceId: string;
    readonly kind: string;
    readonly locator: string;
    readonly coverage?: {
      readonly startDate: string;
      readonly endDate: string;
    };
    readonly recordCount?: number;
    readonly sha256?: string;
  }[];
  readonly recoveries: readonly {
    readonly referencePlayerId: string;
    readonly displayName: string;
    readonly position: string;
    readonly membership: {
      readonly clubId: string;
      /** Raw JSON status; validated against ReferenceMembershipStatus before use. */
      readonly status: string;
    } | null;
    readonly method: string;
    readonly evidenceSourceIds: readonly string[];
    readonly evidenceDate: string;
    readonly transactionRecordId?: string;
    readonly transactionParticipant?: {
      readonly displayName: string;
      readonly position: string;
    };
    readonly rationale: string;
    readonly coverageSourceId: string;
  }[];
};

export type PreCutoffTransactionsV1 = {
  /** Raw JSON version; validated as exactly 1 before use. */
  readonly version: number;
  readonly range: {
    readonly startDate: string;
    readonly endDate: string;
  };
  readonly records: readonly FrozenDatedTransactionsV1['records'][number][];
};

export type PreseasonAcquisitionRecoveryInput = {
  readonly cutoffRecovery: CutoffMembershipRecoveryV1;
  readonly preCutoffTransactions: PreCutoffTransactionsV1;
};

export type PreseasonAcquisitionReconstruction = {
  readonly cutoff: string;
  readonly sourceRecordCount: number;
  readonly atomicParticipantCount: number;
  readonly unsupportedClauses: readonly string[];
  readonly identityUnresolved: readonly string[];
  readonly identityAmbiguous: readonly string[];
  readonly appliedTransactionDates: readonly string[];
  readonly recoveryAppliedPlayerIds: readonly string[];
  readonly replay: ReverseMembershipState;
};

const MEMBERSHIP_STATUSES = new Set<ReferenceMembershipStatus>([
  'active',
  'reserve',
  'pup',
  'nfi',
  'exempt',
  'suspended',
  'other',
]);

const requireStatus = (value: string): ReferenceMembershipStatus => {
  if (!MEMBERSHIP_STATUSES.has(value as ReferenceMembershipStatus)) {
    throw new TypeError(`unsupported frozen membership status: ${value}`);
  }
  return value as ReferenceMembershipStatus;
};

const DESTINATION_CLUBS: Readonly<Record<string, string>> = {
  Arizona: 'nfl-ari',
  Atlanta: 'nfl-atl',
  Baltimore: 'nfl-bal',
  Buffalo: 'nfl-buf',
  Carolina: 'nfl-car',
  Chicago: 'nfl-chi',
  Cincinnati: 'nfl-cin',
  Cleveland: 'nfl-cle',
  Dallas: 'nfl-dal',
  Denver: 'nfl-den',
  Detroit: 'nfl-det',
  'Green Bay': 'nfl-gb',
  Houston: 'nfl-hou',
  Indianapolis: 'nfl-ind',
  Jacksonville: 'nfl-jax',
  'Kansas City': 'nfl-kc',
  'Las Vegas': 'nfl-lv',
  'L.A. Chargers': 'nfl-lac',
  'Los Angeles Chargers': 'nfl-lac',
  'L.A. Rams': 'nfl-lar',
  'Los Angeles Rams': 'nfl-lar',
  Miami: 'nfl-mia',
  Minnesota: 'nfl-min',
  'New England': 'nfl-ne',
  'New Orleans': 'nfl-no',
  'N.Y. Giants': 'nfl-nyg',
  'New York Giants': 'nfl-nyg',
  'N.Y. Jets': 'nfl-nyj',
  'New York Jets': 'nfl-nyj',
  Philadelphia: 'nfl-phi',
  Pittsburgh: 'nfl-pit',
  'San Francisco': 'nfl-sf',
  Seattle: 'nfl-sea',
  Tampa: 'nfl-tb',
  'Tampa Bay': 'nfl-tb',
  Tennessee: 'nfl-ten',
  Washington: 'nfl-was',
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const endpointsEqual = (
  a: ReverseMembershipEndpoint | null,
  b: ReverseMembershipEndpoint | null,
): boolean =>
  a === null || b === null
    ? a === b
    : a.clubId === b.clubId && a.status === b.status;

const endpointFor = (
  endpoint: ParsedTransactionEndpoint,
  sourceClubId: string,
): ReverseMembershipEndpoint | null => {
  if (endpoint === null) return null;
  if (endpoint.club === 'source_team') {
    return { clubId: sourceClubId, status: endpoint.status };
  }
  const clubId = DESTINATION_CLUBS[endpoint.destinationTeam];
  if (clubId === undefined) {
    throw new TypeError(
      `unknown transaction destination team: ${endpoint.destinationTeam}`,
    );
  }
  return { clubId, status: endpoint.status };
};

const applyCutoffRecovery = (
  replay: ReverseMembershipState,
  cutoff: string,
  input: PreseasonAcquisitionRecoveryInput | undefined,
): {
  readonly replay: ReverseMembershipState;
  readonly recoveryAppliedPlayerIds: readonly string[];
} => {
  if (input === undefined) {
    return { replay, recoveryAppliedPlayerIds: [] };
  }

  const { cutoffRecovery, preCutoffTransactions } = input;
  if (cutoffRecovery.version !== 1 || preCutoffTransactions.version !== 1) {
    throw new TypeError('cutoff recovery inputs must use version 1');
  }
  if (cutoffRecovery.cutoff !== cutoff) {
    throw new TypeError('cutoff recovery must match reconstruction cutoff');
  }
  const cutoffDate = cutoff.slice(0, 10);
  if (preCutoffTransactions.range.endDate !== cutoffDate) {
    throw new TypeError(
      'pre-cutoff transaction ledger must end on cutoff date',
    );
  }

  const sourceIds = new Set<string>();
  for (const source of cutoffRecovery.sources) {
    if (!source.sourceId.trim() || sourceIds.has(source.sourceId)) {
      throw new TypeError(
        `duplicate or empty cutoff recovery source: ${source.sourceId}`,
      );
    }
    sourceIds.add(source.sourceId);
    if (
      source.recordCount !== undefined &&
      source.sourceId === 'espn-transactions-2026-01-01-to-08-05' &&
      source.recordCount !== preCutoffTransactions.records.length
    ) {
      throw new TypeError(
        'cutoff recovery ledger record count does not match frozen ledger',
      );
    }
  }

  const ledgerById = new Map<
    string,
    PreCutoffTransactionsV1['records'][number]
  >();
  for (const record of preCutoffTransactions.records) {
    if (ledgerById.has(record.transactionRecordId)) {
      throw new TypeError(
        `duplicate pre-cutoff transaction id: ${record.transactionRecordId}`,
      );
    }
    ledgerById.set(record.transactionRecordId, record);
  }

  const gapPlayers = new Set(replay.unresolved.map((row) => row.playerId));
  const memberships = new Map(
    replay.memberships.map((row) => [row.playerId, row] as const),
  );
  const applied = new Set<string>();

  for (const recovery of [...cutoffRecovery.recoveries].sort((a, b) =>
    compareText(a.referencePlayerId, b.referencePlayerId),
  )) {
    if (applied.has(recovery.referencePlayerId)) {
      throw new TypeError(
        `duplicate cutoff recovery player: ${recovery.referencePlayerId}`,
      );
    }
    if (!gapPlayers.has(recovery.referencePlayerId)) {
      throw new TypeError(
        `cutoff recovery player ${recovery.referencePlayerId} has no replay gap`,
      );
    }
    if (!sourceIds.has(recovery.coverageSourceId)) {
      throw new TypeError(
        `missing cutoff recovery coverage source: ${recovery.coverageSourceId}`,
      );
    }
    for (const sourceId of recovery.evidenceSourceIds) {
      if (!sourceIds.has(sourceId)) {
        throw new TypeError(
          `missing cutoff recovery evidence source: ${sourceId}`,
        );
      }
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(recovery.evidenceDate) ||
      recovery.evidenceDate > cutoffDate
    ) {
      throw new TypeError(
        `cutoff recovery evidence date must be on or before cutoff: ${recovery.referencePlayerId}`,
      );
    }
    const validatedMembership: ReverseMembershipEndpoint | null =
      recovery.membership === null
        ? null
        : {
            clubId: recovery.membership.clubId,
            status: requireStatus(recovery.membership.status),
          };

    if (recovery.method === 'latest_pre_cutoff_transaction') {
      if (
        recovery.transactionRecordId === undefined ||
        recovery.transactionParticipant === undefined
      ) {
        throw new TypeError(
          `transaction-backed cutoff recovery is missing transaction evidence: ${recovery.referencePlayerId}`,
        );
      }
      const record = ledgerById.get(recovery.transactionRecordId);
      if (record === undefined) {
        throw new TypeError(
          `cutoff recovery transaction is absent from frozen ledger: ${recovery.transactionRecordId}`,
        );
      }
      if (record.effectiveAt.slice(0, 10) !== recovery.evidenceDate) {
        throw new TypeError(
          `cutoff recovery transaction date mismatch: ${recovery.transactionRecordId}`,
        );
      }

      let participantFound = false;
      let matchingMembership = false;
      for (const clause of splitRosterTransactionDescription(
        record.description,
      )) {
        const parsed = parseRosterTransactionClause(clause);
        if (parsed.kind !== 'membership_change') continue;
        for (const participant of parsed.participants) {
          if (
            participant.displayName !==
              recovery.transactionParticipant.displayName ||
            participant.position !== recovery.transactionParticipant.position
          ) {
            continue;
          }
          participantFound = true;
          if (
            endpointsEqual(
              endpointFor(parsed.after, record.referenceClubId),
              validatedMembership,
            )
          ) {
            matchingMembership = true;
          }
        }
      }
      if (!participantFound) {
        throw new TypeError(
          `cutoff recovery transaction participant is absent from frozen transaction: ${recovery.transactionRecordId}`,
        );
      }
      if (!matchingMembership) {
        throw new TypeError(
          `cutoff recovery transaction membership disagrees with frozen transaction: ${recovery.transactionRecordId}`,
        );
      }
    } else if (recovery.transactionRecordId !== undefined) {
      throw new TypeError(
        `non-transaction cutoff recovery must not claim a transaction id: ${recovery.referencePlayerId}`,
      );
    }

    if (validatedMembership === null) {
      memberships.delete(recovery.referencePlayerId);
    } else {
      memberships.set(recovery.referencePlayerId, {
        playerId: recovery.referencePlayerId,
        clubId: validatedMembership.clubId,
        status: validatedMembership.status,
        sourceIds: [
          ...new Set([
            recovery.coverageSourceId,
            ...recovery.evidenceSourceIds,
          ]),
        ].sort(compareText),
      });
    }
    applied.add(recovery.referencePlayerId);
  }

  return {
    replay: {
      ...replay,
      memberships: [...memberships.values()].sort((a, b) =>
        compareText(a.playerId, b.playerId),
      ),
      unresolved: replay.unresolved.filter((row) => !applied.has(row.playerId)),
    },
    recoveryAppliedPlayerIds: [...applied].sort(compareText),
  };
};

export const reconstructPreseasonMembership = (
  anchor: FrozenRosterAnchorV1,
  datedTransactions: FrozenDatedTransactionsV1,
  review: TransactionIdentityReviewV1,
  recoveryInput?: PreseasonAcquisitionRecoveryInput,
): PreseasonAcquisitionReconstruction => {
  const resolutionByKey = new Map<
    string,
    TransactionIdentityReviewV1['resolutions'][number]
  >();
  const identityAmbiguous: string[] = [];
  for (const resolution of review.resolutions) {
    const key = `${resolution.transactionRecordId}\u0000${resolution.participantIndex}`;
    if (resolutionByKey.has(key)) identityAmbiguous.push(key);
    else resolutionByKey.set(key, resolution);
  }

  const anchorMemberships: HistoricalMembership[] = anchor.players
    .filter((player) => player.membershipStatus !== null)
    .map((player) => ({
      playerId: player.referencePlayerId,
      clubId: player.referenceClubId,
      status: requireStatus(player.membershipStatus!),
      sourceIds: [anchor.sourceId],
    }));

  const relevantRecords = datedTransactions.records.filter(
    (record) =>
      record.effectiveAt.slice(0, 10) <=
      review.anchorBoundary.reverseThroughDate,
  );
  const reverseTransactions: ReverseMembershipTransaction[] = [];
  const unsupportedClauses: string[] = [];
  const identityUnresolved: string[] = [];
  const appliedTransactionDates: string[] = [];
  let atomicParticipantCount = 0;

  for (const record of relevantRecords) {
    let participantIndex = 0;
    for (const clause of splitRosterTransactionDescription(
      record.description,
    )) {
      const parsed = parseRosterTransactionClause(clause);
      if (parsed.kind === 'unsupported') {
        unsupportedClauses.push(
          `${record.transactionRecordId}: ${parsed.rawClause}`,
        );
        continue;
      }
      if (parsed.kind !== 'membership_change') continue;

      for (const participant of parsed.participants) {
        atomicParticipantCount += 1;
        const key = `${record.transactionRecordId}\u0000${participantIndex}`;
        const resolution = resolutionByKey.get(key);
        if (
          resolution === undefined ||
          resolution.rawName !== participant.displayName ||
          resolution.rawPosition !== participant.position
        ) {
          identityUnresolved.push(key);
          participantIndex += 1;
          continue;
        }

        const effectiveDate = record.effectiveAt.slice(0, 10);
        reverseTransactions.push({
          transactionId: `${record.transactionRecordId}:${participantIndex}`,
          playerId: resolution.referencePlayerId,
          effectiveDate,
          sourceOrder: record.sourceOrder * 100 + participantIndex,
          before: endpointFor(parsed.before, record.referenceClubId),
          after: endpointFor(parsed.after, record.referenceClubId),
          sourceId: 'espn-transactions-2026-08-06-to-15',
        });
        appliedTransactionDates.push(effectiveDate);
        participantIndex += 1;
      }
    }
  }

  const replay = reverseMembershipFromAnchor(
    anchorMemberships,
    reverseTransactions,
    review.cutoff,
    review.anchorBoundary.anchorAsOf,
  );
  const recovered = applyCutoffRecovery(replay, review.cutoff, recoveryInput);

  return {
    cutoff: review.cutoff,
    sourceRecordCount: relevantRecords.length,
    atomicParticipantCount,
    unsupportedClauses: unsupportedClauses.sort(),
    identityUnresolved: identityUnresolved.sort(),
    identityAmbiguous: identityAmbiguous.sort(),
    appliedTransactionDates,
    recoveryAppliedPlayerIds: recovered.recoveryAppliedPlayerIds,
    replay: recovered.replay,
  };
};
