import { hashCanonical } from '@sport-sim/sim-core';
import { parseReferenceSourceManifestV1, referenceSourceIds } from './manifest';
import {
  PRESEASON_REFERENCE_CUTOFF,
  PRESEASON_REFERENCE_TIME_ZONE,
  type ReferenceCapAdjustmentKind,
  type ReferenceClubCapAdjustmentV1,
  type ReferenceClubV1,
  type ReferenceContractV1,
  type ReferenceLeagueEntryV1,
  type ReferenceMembershipStatus,
  type ReferenceMembershipV1,
  type ReferencePlayerV1,
  type ReferenceSeasonAmountV1,
  type ReferenceSnapshotV1,
  type ReferenceSourceFactV1,
} from './types';

const MEMBERSHIP_STATUSES: readonly ReferenceMembershipStatus[] = [
  'active',
  'reserve',
  'pup',
  'nfi',
  'exempt',
  'suspended',
  'practice_squad',
  'practice_squad_reserve',
  'other',
];

const asRecord = (value: unknown, path: string): Record<string, unknown> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
};

const asArray = (value: unknown, path: string): readonly unknown[] => {
  if (!Array.isArray(value)) throw new TypeError(`${path} must be an array`);
  return value;
};

const asString = (value: unknown, path: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${path} must be a non-empty string`);
  }
  return value;
};

const asSafeInt = (value: unknown, path: string, min = 0): number => {
  if (!Number.isSafeInteger(value) || (value as number) < min) {
    throw new TypeError(`${path} must be a safe integer >= ${min}`);
  }
  return value as number;
};

const asInstant = (value: unknown, path: string): string => {
  const text = asString(value, path);
  if (!Number.isFinite(Date.parse(text))) {
    throw new TypeError(`${path} must be an ISO instant with timezone`);
  }
  return text;
};

const asDateOnly = (value: unknown, path: string): string => {
  const text = asString(value, path);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
    !Number.isFinite(Date.parse(`${text}T00:00:00Z`))
  ) {
    throw new TypeError(`${path} must be YYYY-MM-DD`);
  }
  return text;
};

const parseFact = <T>(
  value: unknown,
  path: string,
  knownSources: ReadonlySet<string>,
  parseValue: (raw: unknown, valuePath: string) => T,
): ReferenceSourceFactV1<T> => {
  const row = asRecord(value, path);
  const effectiveAt = asInstant(row.effectiveAt, `${path}.effectiveAt`);
  if (Date.parse(effectiveAt) > Date.parse(PRESEASON_REFERENCE_CUTOFF)) {
    throw new TypeError(
      `${path}.effectiveAt is after the preseason snapshot cutoff`,
    );
  }

  const rawSourceIds = asArray(row.sourceIds, `${path}.sourceIds`);
  if (rawSourceIds.length === 0) {
    throw new TypeError(`${path} requires source provenance`);
  }
  const sourceIds = rawSourceIds.map((sourceId, index) =>
    asString(sourceId, `${path}.sourceIds[${index}]`),
  );
  const unique = new Set(sourceIds);
  if (unique.size !== sourceIds.length) {
    throw new TypeError(`${path}.sourceIds contains duplicate provenance`);
  }
  for (const sourceId of sourceIds) {
    if (!knownSources.has(sourceId)) {
      throw new TypeError(`${path} references unknown source ${sourceId}`);
    }
  }

  return {
    value: parseValue(row.value, `${path}.value`),
    effectiveAt,
    sourceIds,
  };
};

const CAP_ADJUSTMENT_KINDS: readonly ReferenceCapAdjustmentKind[] = [
  'carryover',
  'league_adjustment',
  'other',
];

const parseCapAdjustments = (
  value: unknown,
  path: string,
): readonly ReferenceClubCapAdjustmentV1[] =>
  asArray(value, path).map((item, index) => {
    const row = asRecord(item, `${path}[${index}]`);
    const direction = asString(row.direction, `${path}[${index}].direction`);
    if (direction !== 'credit' && direction !== 'debit') {
      throw new TypeError(`${path}[${index}].direction is not supported`);
    }
    const kind = asString(row.kind, `${path}[${index}].kind`);
    if (!CAP_ADJUSTMENT_KINDS.includes(kind as ReferenceCapAdjustmentKind)) {
      throw new TypeError(`${path}[${index}].kind is not supported`);
    }
    return {
      adjustmentId: asString(
        row.adjustmentId,
        `${path}[${index}].adjustmentId`,
      ),
      season: asSafeInt(row.season, `${path}[${index}].season`, 1900),
      direction,
      amount: asSafeInt(row.amount, `${path}[${index}].amount`),
      kind: kind as ReferenceCapAdjustmentKind,
      reason: asString(row.reason, `${path}[${index}].reason`),
    };
  });

const parseLeagueEntry = (
  value: unknown,
  path: string,
): ReferenceLeagueEntryV1 => {
  const row = asRecord(value, path);
  const kind = asString(row.kind, `${path}.kind`);
  if (kind === 'drafted') {
    return {
      kind,
      draftSeason: asSafeInt(row.draftSeason, `${path}.draftSeason`, 1900),
      round: asSafeInt(row.round, `${path}.round`, 1),
    };
  }
  if (kind === 'undrafted' || kind === 'other') {
    return {
      kind,
      entrySeason: asSafeInt(row.entrySeason, `${path}.entrySeason`, 1900),
    };
  }
  throw new TypeError(`${path}.kind is not supported`);
};

const parseClub = (
  value: unknown,
  index: number,
  sources: ReadonlySet<string>,
): ReferenceClubV1 => {
  const path = `clubs[${index}]`;
  const row = asRecord(value, path);
  return {
    referenceClubId: asString(row.referenceClubId, `${path}.referenceClubId`),
    slot: asSafeInt(row.slot, `${path}.slot`, 1),
    displayName: parseFact(
      row.displayName,
      `${path}.displayName`,
      sources,
      asString,
    ),
    ...(row.capAdjustments === undefined
      ? {}
      : {
          capAdjustments: parseFact(
            row.capAdjustments,
            `${path}.capAdjustments`,
            sources,
            parseCapAdjustments,
          ),
        }),
  };
};

const parsePlayer = (
  value: unknown,
  index: number,
  sources: ReadonlySet<string>,
): ReferencePlayerV1 => {
  const path = `players[${index}]`;
  const row = asRecord(value, path);
  return {
    referencePlayerId: asString(
      row.referencePlayerId,
      `${path}.referencePlayerId`,
    ),
    displayName: parseFact(
      row.displayName,
      `${path}.displayName`,
      sources,
      asString,
    ),
    position: parseFact(row.position, `${path}.position`, sources, asString),
    dateOfBirth: parseFact(
      row.dateOfBirth,
      `${path}.dateOfBirth`,
      sources,
      asDateOnly,
    ),
    experienceSeasons: parseFact(
      row.experienceSeasons,
      `${path}.experienceSeasons`,
      sources,
      (raw, valuePath) => asSafeInt(raw, valuePath),
    ),
    ...(row.creditedSeasons === undefined
      ? {}
      : {
          creditedSeasons: parseFact(
            row.creditedSeasons,
            `${path}.creditedSeasons`,
            sources,
            (raw, valuePath) => asSafeInt(raw, valuePath),
          ),
        }),
    ...(row.accruedSeasons === undefined
      ? {}
      : {
          accruedSeasons: parseFact(
            row.accruedSeasons,
            `${path}.accruedSeasons`,
            sources,
            (raw, valuePath) => asSafeInt(raw, valuePath),
          ),
        }),
    ...(row.leagueEntry === undefined
      ? {}
      : {
          leagueEntry: parseFact(
            row.leagueEntry,
            `${path}.leagueEntry`,
            sources,
            parseLeagueEntry,
          ),
        }),
    ...(row.heightInches === undefined
      ? {}
      : {
          heightInches: parseFact(
            row.heightInches,
            `${path}.heightInches`,
            sources,
            (raw, valuePath) => asSafeInt(raw, valuePath, 1),
          ),
        }),
    ...(row.weightPounds === undefined
      ? {}
      : {
          weightPounds: parseFact(
            row.weightPounds,
            `${path}.weightPounds`,
            sources,
            (raw, valuePath) => asSafeInt(raw, valuePath, 1),
          ),
        }),
    ...(row.contractId === undefined
      ? {}
      : { contractId: asString(row.contractId, `${path}.contractId`) }),
  };
};

const parseMembership = (
  value: unknown,
  index: number,
  sources: ReadonlySet<string>,
): ReferenceMembershipV1 => {
  const path = `memberships[${index}]`;
  const row = asRecord(value, path);
  return {
    playerId: asString(row.playerId, `${path}.playerId`),
    clubId: asString(row.clubId, `${path}.clubId`),
    status: parseFact(
      row.status,
      `${path}.status`,
      sources,
      (raw, valuePath) => {
        const status = asString(raw, valuePath);
        if (
          !MEMBERSHIP_STATUSES.includes(status as ReferenceMembershipStatus)
        ) {
          throw new TypeError(
            `${valuePath} is not a supported membership status`,
          );
        }
        return status as ReferenceMembershipStatus;
      },
    ),
  };
};

const parseSeasonAmounts = (
  value: unknown,
  path: string,
): readonly ReferenceSeasonAmountV1[] =>
  asArray(value, path).map((item, index) => {
    const row = asRecord(item, `${path}[${index}]`);
    return {
      season: asSafeInt(row.season, `${path}[${index}].season`, 1900),
      amount: asSafeInt(row.amount, `${path}[${index}].amount`),
    };
  });

const parseContract = (
  value: unknown,
  index: number,
  sources: ReadonlySet<string>,
): ReferenceContractV1 => {
  const path = `contracts[${index}]`;
  const row = asRecord(value, path);
  return {
    referenceContractId: asString(
      row.referenceContractId,
      `${path}.referenceContractId`,
    ),
    playerId: asString(row.playerId, `${path}.playerId`),
    clubId: asString(row.clubId, `${path}.clubId`),
    startSeason: parseFact(
      row.startSeason,
      `${path}.startSeason`,
      sources,
      (raw, valuePath) => asSafeInt(raw, valuePath, 1900),
    ),
    endSeason: parseFact(
      row.endSeason,
      `${path}.endSeason`,
      sources,
      (raw, valuePath) => asSafeInt(raw, valuePath, 1900),
    ),
    baseSalaryBySeason: parseFact(
      row.baseSalaryBySeason,
      `${path}.baseSalaryBySeason`,
      sources,
      parseSeasonAmounts,
    ),
    signingBonus: parseFact(
      row.signingBonus,
      `${path}.signingBonus`,
      sources,
      (raw, valuePath) => asSafeInt(raw, valuePath),
    ),
    guaranteedAmount: parseFact(
      row.guaranteedAmount,
      `${path}.guaranteedAmount`,
      sources,
      (raw, valuePath) => asSafeInt(raw, valuePath),
    ),
  };
};

const uniqueBy = <T>(
  items: readonly T[],
  key: (item: T) => string,
  label: string,
): void => {
  const seen = new Set<string>();
  for (const item of items) {
    const value = key(item);
    if (seen.has(value)) throw new TypeError(`duplicate ${label}: ${value}`);
    seen.add(value);
  }
};

export const parseReferenceSnapshotV1 = (
  value: unknown,
): ReferenceSnapshotV1 => {
  const row = asRecord(value, 'snapshot');
  if (row.schemaVersion !== 1)
    throw new TypeError('snapshot.schemaVersion must be 1');
  if (row.effectiveAt !== PRESEASON_REFERENCE_CUTOFF) {
    throw new TypeError(
      `snapshot cutoff must be ${PRESEASON_REFERENCE_CUTOFF}`,
    );
  }
  if (row.timeZone !== PRESEASON_REFERENCE_TIME_ZONE) {
    throw new TypeError(
      `snapshot timeZone must be ${PRESEASON_REFERENCE_TIME_ZONE}`,
    );
  }

  const sourceManifest = parseReferenceSourceManifestV1(row.sourceManifest);
  const sources = referenceSourceIds(sourceManifest);
  const clubs = asArray(row.clubs, 'clubs').map((club, index) =>
    parseClub(club, index, sources),
  );
  if (clubs.length !== 32)
    throw new TypeError('complete snapshot must contain exactly 32 clubs');
  uniqueBy(clubs, (club) => club.referenceClubId, 'club id');
  uniqueBy(clubs, (club) => String(club.slot), 'club slot');
  if (clubs.some((club) => club.slot > 32))
    throw new TypeError('club slot must be between 1 and 32');

  const players = asArray(row.players, 'players').map((player, index) =>
    parsePlayer(player, index, sources),
  );
  uniqueBy(players, (player) => player.referencePlayerId, 'player id');

  const memberships = asArray(row.memberships, 'memberships').map(
    (membership, index) => parseMembership(membership, index, sources),
  );
  uniqueBy(
    memberships,
    (membership) => membership.playerId,
    'player membership',
  );

  const contracts = asArray(row.contracts, 'contracts').map((contract, index) =>
    parseContract(contract, index, sources),
  );
  uniqueBy(
    contracts,
    (contract) => contract.referenceContractId,
    'contract id',
  );

  const clubIds = new Set(clubs.map((club) => club.referenceClubId));
  const playerIds = new Set(players.map((player) => player.referencePlayerId));
  const contractIds = new Set(
    contracts.map((contract) => contract.referenceContractId),
  );
  for (const membership of memberships) {
    if (!playerIds.has(membership.playerId))
      throw new TypeError(
        `membership references unknown player ${membership.playerId}`,
      );
    if (!clubIds.has(membership.clubId))
      throw new TypeError(
        `membership references unknown club ${membership.clubId}`,
      );
  }
  for (const player of players) {
    if (
      player.contractId !== undefined &&
      !contractIds.has(player.contractId)
    ) {
      throw new TypeError(
        `player ${player.referencePlayerId} references unknown contract ${player.contractId}`,
      );
    }
  }
  for (const contract of contracts) {
    if (!playerIds.has(contract.playerId))
      throw new TypeError(
        `contract references unknown player ${contract.playerId}`,
      );
    if (!clubIds.has(contract.clubId))
      throw new TypeError(
        `contract references unknown club ${contract.clubId}`,
      );
    if (contract.endSeason.value < contract.startSeason.value) {
      throw new TypeError(
        `contract ${contract.referenceContractId} ends before it starts`,
      );
    }
  }

  return {
    schemaVersion: 1,
    snapshotId: asString(row.snapshotId, 'snapshot.snapshotId'),
    effectiveAt: PRESEASON_REFERENCE_CUTOFF,
    timeZone: PRESEASON_REFERENCE_TIME_ZONE,
    normalizedDataSchemaVersion: asString(
      row.normalizedDataSchemaVersion,
      'snapshot.normalizedDataSchemaVersion',
    ),
    importerVersion: asString(row.importerVersion, 'snapshot.importerVersion'),
    sourceManifest,
    clubs,
    players,
    memberships,
    contracts,
  };
};

export const hashReferenceSnapshot = (snapshot: ReferenceSnapshotV1): string =>
  hashCanonical(snapshot);
