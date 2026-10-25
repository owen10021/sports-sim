import {
  auditPreseasonCapReadiness,
  type AuditableReferenceContractV1,
  type ReferenceMembershipStatus,
  type ReferenceSnapshotV1,
} from '@sport-sim/reference-data';
import {
  WorldKernel,
  createWorld,
  hashCanonical,
  requireTransactionRules,
  rulesetRefOf,
  sealSeed,
  sealSnapshot,
  validateForWorldCreation,
  type CareerSnapshot,
  type FootballWorld,
  type LeagueRulesetManifest,
  type RosterDesignation,
  type RosterStatus,
  type WorldSeedManifest,
  worldId,
} from '@sport-sim/sim-core';
import { PRODUCTION_CLUB_IDENTITIES } from './clubs';
import { productionFrontOfficeSubstrate } from './frontOffice';
import type { FictionalIdentityCompileResult } from './types';

export type ProductionSeedCompileConfig = {
  readonly seedId: string;
  readonly seedVersion: number;
  readonly rngSeed32: number;
  readonly ruleset: LeagueRulesetManifest;
  /** Deterministic artifact timestamp for the derived rights-safe content receipt. */
  readonly compiledAt: string;
};

export class ProductionSeedCompileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProductionSeedCompileError';
  }
}

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const opaqueRecordId = (
  kind: string,
  referenceId: string,
  identitySeedVersion: string,
): string =>
  `${kind}-${hashCanonical([kind, identitySeedVersion, referenceId]).slice(0, 16)}`;

type ProductionRosterState = {
  readonly status: RosterStatus;
  readonly designation?: RosterDesignation;
};

const rosterMembershipState = (
  status: ReferenceMembershipStatus,
): ProductionRosterState => {
  switch (status) {
    case 'active':
    case 'reserve':
    case 'practice_squad':
      return { status };
    case 'pup':
      return { status: 'active', designation: 'pup' };
    case 'nfi':
      return { status: 'active', designation: 'nfi' };
    case 'exempt':
      return { status: 'active', designation: 'international_exempt' };
    default:
      throw new ProductionSeedCompileError(
        `unsupported roster status "${status}" cannot be represented exactly in the current production roster model`,
      );
  }
};

export const compileProductionLeagueSeed = (
  snapshot: ReferenceSnapshotV1,
  auditableContracts: readonly AuditableReferenceContractV1[],
  identity: FictionalIdentityCompileResult,
  config: ProductionSeedCompileConfig,
): WorldSeedManifest => {
  if (snapshot.clubs.length !== 32 || identity.content.clubs.length !== 32) {
    throw new ProductionSeedCompileError(
      'production seed requires exactly 32 reference and fictional clubs',
    );
  }

  const tx = requireTransactionRules(config.ruleset);
  const readiness = auditPreseasonCapReadiness(
    snapshot,
    auditableContracts,
    tx,
  );
  if (readiness.productionSeedBlocked) {
    const codes = [
      ...new Set(readiness.blockers.map((blocker) => blocker.code)),
    ].sort(compareText);
    throw new ProductionSeedCompileError(
      `production readiness blocked: ${codes.join(', ')}`,
    );
  }

  const startDate = snapshot.effectiveAt.slice(0, 10);
  const contentClubsBySlot = new Map(
    identity.content.clubs.map((club) => [club.slot, club.clubId]),
  );
  const authoredClubById = new Map(
    PRODUCTION_CLUB_IDENTITIES.map((club) => [club.clubId, club]),
  );
  const clubIdByReference = new Map<string, string>();
  for (const club of [...snapshot.clubs].sort((a, b) => a.slot - b.slot)) {
    const clubId = contentClubsBySlot.get(club.slot);
    if (clubId === undefined || !authoredClubById.has(clubId)) {
      throw new ProductionSeedCompileError(
        `fictional club identity missing for reference slot ${club.slot}`,
      );
    }
    clubIdByReference.set(club.referenceClubId, clubId);
  }

  const personIdByReference = new Map<string, string>();
  for (const entry of identity.review.entries) {
    if (personIdByReference.has(entry.referencePlayerId)) {
      throw new ProductionSeedCompileError(
        `duplicate fictional mapping for ${entry.referencePlayerId}`,
      );
    }
    personIdByReference.set(entry.referencePlayerId, entry.personId);
  }
  if (personIdByReference.size !== snapshot.players.length) {
    throw new ProductionSeedCompileError(
      'fictional identity review does not cover every reference player exactly once',
    );
  }
  const contentPersonById = new Map(
    identity.content.people.map((person) => [person.personId, person]),
  );

  const auditByReferenceContract = new Map(
    auditableContracts.map((contract) => [
      contract.referenceContractId,
      contract,
    ]),
  );
  const resultByReferenceContract = new Map(
    readiness.contractReport.results.map((result) => [
      result.referenceContractId,
      result,
    ]),
  );

  const initialOrganizations = [...snapshot.clubs]
    .sort((a, b) => a.slot - b.slot)
    .map((club) => {
      const clubId = clubIdByReference.get(club.referenceClubId)!;
      return {
        id: clubId,
        kind: 'organization' as const,
        name: authoredClubById.get(clubId)!.displayName,
      };
    });
  const frontOffice = productionFrontOfficeSubstrate(
    initialOrganizations.map((organization) => organization.id),
    startDate,
  );
  const initialPeople = [...snapshot.players]
    .sort((a, b) => compareText(a.referencePlayerId, b.referencePlayerId))
    .map((player) => {
      const personId = personIdByReference.get(player.referencePlayerId);
      const contentPerson =
        personId === undefined ? undefined : contentPersonById.get(personId);
      if (personId === undefined || contentPerson === undefined) {
        throw new ProductionSeedCompileError(
          `fictional person identity missing for ${player.referencePlayerId}`,
        );
      }
      return {
        id: personId,
        kind: 'person' as const,
        name: contentPerson.displayName,
      };
    });

  const players = [...snapshot.players]
    .sort((a, b) => compareText(a.referencePlayerId, b.referencePlayerId))
    .map((player) => {
      const personId = personIdByReference.get(player.referencePlayerId)!;
      return {
        personId,
        birthDate: player.dateOfBirth.value,
        primaryRole: player.position.value,
        roleTags: [player.position.value],
        capabilities: [],
        creditedSeasons: player.creditedSeasons!.value,
        accruedSeasons: player.accruedSeasons!.value,
        leagueEntry: { ...player.leagueEntry!.value },
      };
    });

  const contracts = [...snapshot.contracts]
    .sort((a, b) => compareText(a.referenceContractId, b.referenceContractId))
    .map((contract) => {
      const audit = auditByReferenceContract.get(contract.referenceContractId);
      const result = resultByReferenceContract.get(
        contract.referenceContractId,
      );
      const personId = personIdByReference.get(contract.playerId);
      const clubId = clubIdByReference.get(contract.clubId);
      if (audit === undefined || result?.simTerms === undefined) {
        throw new ProductionSeedCompileError(
          `contract ${contract.referenceContractId} lacks exact audited sim terms`,
        );
      }
      if (personId === undefined || clubId === undefined) {
        throw new ProductionSeedCompileError(
          `contract ${contract.referenceContractId} cannot map to fictional identities`,
        );
      }
      // This contract already exists when the universe begins. Runtime authority starts at
      // the seed boundary; do not fabricate a historical signing date that the source
      // evidence does not prove.
      const signedAt = startDate;
      return {
        id: opaqueRecordId(
          'contract',
          contract.referenceContractId,
          identity.content.identitySeedVersion,
        ),
        playerId: personId,
        organizationId: clubId,
        signedAt,
        startSeason: result.simTerms.startSeason,
        signingBonus: result.simTerms.signingBonus,
        ...(result.simTerms.prepaidBonusProrationBySeason === undefined
          ? {}
          : {
              prepaidBonusProrationBySeason:
                result.simTerms.prepaidBonusProrationBySeason.map((row) => ({
                  season: row.season,
                  amount: row.amount,
                })),
            }),
        years: result.simTerms.years.map((year) => ({
          season: year.season,
          baseSalary: year.baseSalary,
          rosterBonus: year.rosterBonus,
          guaranteedBase: year.guaranteedBase,
        })),
      };
    });
  const contractByPlayer = new Map(
    contracts.map((contract) => [contract.playerId, contract]),
  );

  const memberships = [...snapshot.memberships]
    .sort((a, b) => compareText(a.playerId, b.playerId))
    .map((membership) => {
      const personId = personIdByReference.get(membership.playerId);
      const clubId = clubIdByReference.get(membership.clubId);
      if (personId === undefined || clubId === undefined) {
        throw new ProductionSeedCompileError(
          `membership for ${membership.playerId} cannot map to fictional identities`,
        );
      }
      const contract = contractByPlayer.get(personId);
      if (contract === undefined || contract.organizationId !== clubId) {
        throw new ProductionSeedCompileError(
          `membership for ${membership.playerId} has no representable active contract with its club`,
        );
      }
      const rosterState = rosterMembershipState(membership.status.value);
      return {
        id: opaqueRecordId(
          'membership',
          membership.playerId,
          identity.content.identitySeedVersion,
        ),
        playerId: personId,
        organizationId: clubId,
        ...rosterState,
        effectiveFrom: startDate,
        effectiveUntil: null,
        sourceRecordId: contract.id,
      };
    });

  const rights = contracts.map((contract) => ({
    id: opaqueRecordId(
      'right',
      contract.id,
      identity.content.identitySeedVersion,
    ),
    playerId: contract.playerId,
    holderOrganizationId: contract.organizationId,
    kind: 'contract' as const,
    sourceRecordId: contract.id,
    effectiveFrom: contract.signedAt,
    effectiveUntil: null,
  }));

  const organizationCapAdjustments = [...snapshot.clubs]
    .sort((a, b) => a.slot - b.slot)
    .flatMap((club) => {
      const clubId = clubIdByReference.get(club.referenceClubId)!;
      return (club.capAdjustments?.value ?? []).map((adjustment) => ({
        id: opaqueRecordId(
          'cap-adjustment',
          `${club.referenceClubId}:${adjustment.adjustmentId}`,
          identity.content.identitySeedVersion,
        ),
        organizationId: clubId,
        season: adjustment.season,
        direction: adjustment.direction,
        amount: adjustment.amount,
        reason: adjustment.reason,
        sourceRecordId: opaqueRecordId(
          'cap-source',
          `${club.referenceClubId}:${adjustment.adjustmentId}`,
          identity.content.identitySeedVersion,
        ),
      }));
    })
    .sort((a, b) => compareText(a.id, b.id));

  const seed = sealSeed({
    schemaVersion: 1,
    seedId: config.seedId,
    seedVersion: config.seedVersion,
    ruleset: rulesetRefOf(config.ruleset),
    rngSeed32: config.rngSeed32,
    startDate,
    provenance: [
      {
        sourceId: `league-content-${identity.content.contentHash.slice(0, 16)}`,
        sourceKind: 'derived',
        retrievedAt: config.compiledAt,
        effectiveAsOf: startDate,
        validationStatus: 'verified',
        note: `rights-safe league content ${identity.content.contentHash}`,
      },
    ],
    initialEntities: [
      ...initialOrganizations,
      ...initialPeople,
      ...frontOffice.initialEntities,
    ].sort((a, b) => compareText(a.id, b.id)),
    organizationSubstrate: frontOffice.organizationSubstrate,
    packageCSubstrate: {
      players,
      rights: [...rights].sort((a, b) => compareText(a.id, b.id)),
      memberships: [...memberships].sort((a, b) => compareText(a.id, b.id)),
      contracts: [...contracts].sort((a, b) => compareText(a.id, b.id)),
      organizationCapAdjustments,
      agentClients: [],
      playerPreferences: [],
      evaluatorProfiles: [],
      draftClasses: [],
      draftPicks: [],
      waiverPriority: initialOrganizations.map(
        (organization) => organization.id,
      ),
    },
  });

  const validation = validateForWorldCreation(seed, config.ruleset);
  if (!validation.ok) {
    throw new ProductionSeedCompileError(
      `compiled production seed failed world validation: ${validation.issues.map((issue) => issue.code).join(', ')}`,
    );
  }
  return seed;
};

export type ProductionLeagueBoot = {
  readonly seed: WorldSeedManifest;
  readonly world: FootballWorld;
};

/** Compile and boot the rights-safe production universe through the same authoritative
 * world-creation path used by every career. This is deliberately thin: production
 * content does not get a second bootstrap model or hidden mutation path. */
export const compileAndBootProductionLeague = (
  snapshot: ReferenceSnapshotV1,
  auditableContracts: readonly AuditableReferenceContractV1[],
  identity: FictionalIdentityCompileResult,
  config: ProductionSeedCompileConfig,
  productionWorldId: string,
): ProductionLeagueBoot => {
  const seed = compileProductionLeagueSeed(
    snapshot,
    auditableContracts,
    identity,
    config,
  );
  const world = createWorld(seed, config.ruleset, {
    newWorldId: () => worldId(productionWorldId),
  });
  return { seed, world };
};

export type ProductionLeaguePersistenceBoot = ProductionLeagueBoot & {
  readonly snapshot: CareerSnapshot;
};

/** Boot production content through the authoritative world path, then derive the
 * persistence genesis snapshot from the real kernel rather than hand-authored metadata. */
export const compileBootAndSealProductionLeague = (
  snapshot: ReferenceSnapshotV1,
  auditableContracts: readonly AuditableReferenceContractV1[],
  identity: FictionalIdentityCompileResult,
  config: ProductionSeedCompileConfig,
  productionWorldId: string,
): ProductionLeaguePersistenceBoot => {
  const boot = compileAndBootProductionLeague(
    snapshot,
    auditableContracts,
    identity,
    config,
    productionWorldId,
  );
  const kernel = WorldKernel.fromGenesis(boot.world, config.ruleset);
  const sealed = sealSnapshot({
    world: kernel.world,
    chainHead: kernel.chainHead,
    eventCount: kernel.eventCount,
    knownCommandIds: kernel.knownCommandIds,
  });
  return { ...boot, snapshot: sealed };
};
