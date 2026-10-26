import { describe, expect, it } from 'vitest';
import {
  PRESEASON_REFERENCE_CUTOFF,
  PRESEASON_REFERENCE_TIME_ZONE,
  type AuditableReferenceContractV1,
  type ReferenceSnapshotV1,
} from '@sport-sim/reference-data';
import {
  MemoryCareerStore,
  SYNTHETIC_PACKAGE_C_RULESET,
  buildPackageFContractWorkspace,
  buildPackageFPlayerProfile,
  buildPackageFRosterView,
  entityId,
  validateForWorldCreation,
  verifyCareerReplay,
} from '@sport-sim/sim-core';
import {
  PRODUCTION_CLUB_IDENTITIES,
  compileFictionalIdentityWithReview,
  compileProductionLeagueSeed,
  compileAndBootProductionLeague,
  compileBootAndSealProductionLeague,
  productionGmPersonId,
  productionOwnerPersonId,
  type FictionalIdentityConfig,
} from '../src/index';

const fact = <T>(value: T) => ({
  value,
  effectiveAt: PRESEASON_REFERENCE_CUTOFF,
  sourceIds: ['fixture-source'],
});

const CONFIG: FictionalIdentityConfig = {
  compilerVersion: 'production-seed-test-identity-v1',
  identitySeedVersion: 'production-seed-test-seed-v1',
  namePolicyVersion: 'production-seed-test-names-v1',
};

const snapshot = (): ReferenceSnapshotV1 => {
  const clubs = Array.from({ length: 32 }, (_, index) => ({
    referenceClubId: `ref-club-${String(index + 1).padStart(2, '0')}`,
    slot: index + 1,
    displayName: fact(`Reference Club ${index + 1}`),
    capAdjustments: fact([]),
  }));
  const players = clubs.map((club, index) => ({
    referencePlayerId: `ref-player-${String(index + 1).padStart(2, '0')}`,
    displayName: fact(`Reference Player ${index + 1}`),
    position: fact(index % 2 === 0 ? 'WR' : 'CB'),
    dateOfBirth: fact(`2000-01-${String((index % 28) + 1).padStart(2, '0')}`),
    experienceSeasons: fact(2),
    creditedSeasons: fact(2),
    accruedSeasons: fact(2),
    leagueEntry: fact({ kind: 'undrafted' as const, entrySeason: 2024 }),
    contractId: `ref-contract-${String(index + 1).padStart(2, '0')}`,
  }));
  const memberships = players.map((player, index) => ({
    playerId: player.referencePlayerId,
    clubId: clubs[index]!.referenceClubId,
    status: fact('active' as const),
  }));
  const contracts = players.map((player, index) => ({
    referenceContractId: `ref-contract-${String(index + 1).padStart(2, '0')}`,
    playerId: player.referencePlayerId,
    clubId: clubs[index]!.referenceClubId,
    startSeason: fact(2026),
    endSeason: fact(2026),
    baseSalaryBySeason: fact([{ season: 2026, amount: 885_000 }]),
    signingBonus: fact(0),
    guaranteedAmount: fact(0),
  }));
  return {
    schemaVersion: 1,
    snapshotId: 'production-seed-test-snapshot',
    effectiveAt: PRESEASON_REFERENCE_CUTOFF,
    timeZone: PRESEASON_REFERENCE_TIME_ZONE,
    normalizedDataSchemaVersion: 'reference-snapshot-v1',
    importerVersion: 'production-seed-test-importer-v1',
    sourceManifest: {
      version: 1,
      sources: [
        {
          sourceId: 'fixture-source',
          kind: 'official_league',
          locator: 'https://example.invalid/fixture',
          retrievedAt: '2026-10-24T12:00:00Z',
          effectiveAt: PRESEASON_REFERENCE_CUTOFF,
        },
      ],
    },
    clubs,
    players,
    memberships,
    contracts,
  };
};

const auditableContracts = (
  source = snapshot(),
): readonly AuditableReferenceContractV1[] =>
  source.contracts.map((contract) => ({
    ...contract,
    auditDetails: {
      signedAt: fact('2026-05-01'),
      rosterBonusBySeason: fact([{ season: 2026, amount: 0 }]),
      guaranteedBaseBySeason: fact([{ season: 2026, amount: 0 }]),
      aggregateGuaranteeScope: 'total_guaranteed_cash',
      salaryCapTreatment: fact('standard' as const),
      structuralTerms: [],
      completeness: 'complete_public_economic_terms',
    },
  }));

const compile = (
  source = snapshot(),
  contracts = auditableContracts(source),
) => {
  const identity = compileFictionalIdentityWithReview(source, CONFIG);
  return compileProductionLeagueSeed(source, contracts, identity, {
    seedId: 'production-preseason-v1',
    seedVersion: 1,
    rngSeed32: 0x12345678,
    ruleset: SYNTHETIC_PACKAGE_C_RULESET,
    compiledAt: '2026-10-24T12:00:00Z',
  });
};

describe('production preseason world seed adapter', () => {
  it('boots the compiled production seed into the authoritative world deterministically', () => {
    const source = snapshot();
    const identity = compileFictionalIdentityWithReview(source, CONFIG);
    const config = {
      seedId: 'production-preseason-v1',
      seedVersion: 1,
      rngSeed32: 0x12345678,
      ruleset: SYNTHETIC_PACKAGE_C_RULESET,
      compiledAt: '2026-10-24T12:00:00Z',
    } as const;
    const first = compileAndBootProductionLeague(
      source,
      auditableContracts(source),
      identity,
      config,
      'world-production-acceptance',
    );
    const second = compileAndBootProductionLeague(
      structuredClone(source),
      auditableContracts(source),
      identity,
      config,
      'world-production-acceptance',
    );

    expect(second.seed).toEqual(first.seed);
    expect(second.world).toEqual(first.world);
    expect(first.world.simDate).toBe('2026-08-05');
    expect(first.world.roster.memberships).toHaveLength(32);
    expect(first.world.contracts.agreements).toHaveLength(32);
    expect(first.world.roster.rights).toHaveLength(32);
  });

  it('boots one legitimate owner and GM seat per club and serves Package F front-office reads', () => {
    const source = snapshot();
    const identity = compileFictionalIdentityWithReview(source, CONFIG);
    const result = compileAndBootProductionLeague(
      source,
      auditableContracts(source),
      identity,
      {
        seedId: 'production-preseason-v1',
        seedVersion: 1,
        rngSeed32: 0x12345678,
        ruleset: SYNTHETIC_PACKAGE_C_RULESET,
        compiledAt: '2026-10-24T12:00:00Z',
      },
      'world-production-front-office',
    );

    const ownerIds = new Set(
      PRODUCTION_CLUB_IDENTITIES.map((club) =>
        productionOwnerPersonId(club.clubId),
      ),
    );
    const gmIds = new Set(
      PRODUCTION_CLUB_IDENTITIES.map((club) =>
        productionGmPersonId(club.clubId),
      ),
    );
    expect(
      result.world.people.roleEpisodes.filter(
        (episode) => episode.role === 'owner' && ownerIds.has(episode.personId),
      ),
    ).toHaveLength(32);
    expect(
      result.world.people.roleEpisodes.filter(
        (episode) =>
          episode.role === 'general_manager' && gmIds.has(episode.personId),
      ),
    ).toHaveLength(32);

    for (const club of PRODUCTION_CLUB_IDENTITIES) {
      const viewer = {
        organizationId: entityId(club.clubId),
        actorPersonId: entityId(productionGmPersonId(club.clubId)),
      };
      const roster = buildPackageFRosterView(
        result.world,
        viewer,
        SYNTHETIC_PACKAGE_C_RULESET,
      );
      expect(roster.rows).toHaveLength(1);
      expect(roster.actions.every((action) => action.enabled)).toBe(true);
      const profile = buildPackageFPlayerProfile(
        result.world,
        viewer,
        roster.rows[0]!.playerId,
        { entry: 'roster' },
        SYNTHETIC_PACKAGE_C_RULESET,
      );
      const serialized = JSON.stringify(profile);
      expect(serialized).not.toContain('"rating"');
      expect(serialized).not.toContain('"potential"');
      expect(serialized).not.toContain('"xp"');

      const contract = buildPackageFContractWorkspace(
        result.world,
        viewer,
        roster.rows[0]!.playerId,
        SYNTHETIC_PACKAGE_C_RULESET,
      );
      expect(contract.contract).not.toBeNull();
      expect(contract.releaseConsequences).not.toBeNull();
      expect(contract.releaseConsequencesUnavailableReason).toBeUndefined();
    }
  });

  it('seals the booted production universe as a persistence-ready genesis snapshot', () => {
    const source = snapshot();
    const identity = compileFictionalIdentityWithReview(source, CONFIG);
    const result = compileBootAndSealProductionLeague(
      source,
      auditableContracts(source),
      identity,
      {
        seedId: 'production-preseason-v1',
        seedVersion: 1,
        rngSeed32: 0x12345678,
        ruleset: SYNTHETIC_PACKAGE_C_RULESET,
        compiledAt: '2026-10-24T12:00:00Z',
      },
      'world-production-persistence',
    );

    expect(result.snapshot.world).toEqual(result.world);
    expect(result.snapshot.worldId).toBe('world-production-persistence');
    expect(result.snapshot.revision).toBe(0);
    expect(result.snapshot.eventCount).toBe(0);
    expect(result.snapshot.knownCommandIds).toEqual([]);
  });

  it('persists, reloads and replay-verifies the sealed production genesis', async () => {
    const source = snapshot();
    const identity = compileFictionalIdentityWithReview(source, CONFIG);
    const result = compileBootAndSealProductionLeague(
      source,
      auditableContracts(source),
      identity,
      {
        seedId: 'production-preseason-v1',
        seedVersion: 1,
        rngSeed32: 0x12345678,
        ruleset: SYNTHETIC_PACKAGE_C_RULESET,
        compiledAt: '2026-10-24T12:00:00Z',
      },
      'world-production-persistence-roundtrip',
    );

    const store = new MemoryCareerStore();
    await store.initialize();
    await store.saveCommit({
      snapshot: result.snapshot,
      commands: [],
      events: [],
    });

    const restarted = MemoryCareerStore.fromState(store.exportState());
    await restarted.initialize();
    const loaded = await restarted.loadLatest();
    expect(loaded).toEqual(result.snapshot);

    const replay = await verifyCareerReplay(
      restarted,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    expect(replay.ok).toBe(true);
    expect(replay.reasons).toEqual([]);
    expect(replay.fingerprint).toBe(result.snapshot.worldFingerprint);
    expect(replay.chainHead).toBe(result.snapshot.chainHead);
  });
  it('builds a deterministic 32-club seed accepted by the existing world validator without reference ids or names', () => {
    const source = snapshot();
    const first = compile(source, auditableContracts(source));
    const second = compile(structuredClone(source), auditableContracts(source));

    expect(second).toEqual(first);
    expect(
      validateForWorldCreation(first, SYNTHETIC_PACKAGE_C_RULESET),
    ).toEqual({
      ok: true,
    });
    expect(first.startDate).toBe('2026-08-05');
    expect(
      first.initialEntities.filter((entity) => entity.kind === 'organization'),
    ).toHaveLength(32);
    expect(
      first.initialEntities.filter((entity) => entity.kind === 'person'),
    ).toHaveLength(96); // 32 players + one owner seat and one GM seat per club.
    expect(first.organizationSubstrate?.roleEpisodes).toHaveLength(64);
    expect(first.packageCSubstrate?.players).toHaveLength(32);
    expect(first.packageCSubstrate?.memberships).toHaveLength(32);
    expect(first.packageCSubstrate?.contracts).toHaveLength(32);
    expect(first.packageCSubstrate?.rights).toHaveLength(32);
    expect(first.packageCSubstrate?.waiverPriority).toHaveLength(32);

    const membershipCounts = new Map<string, number>();
    for (const membership of first.packageCSubstrate?.memberships ?? []) {
      membershipCounts.set(
        membership.organizationId,
        (membershipCounts.get(membership.organizationId) ?? 0) + 1,
      );
    }
    expect([...membershipCounts.values()]).toEqual(Array(32).fill(1));

    const serialized = JSON.stringify(first);
    expect(serialized).not.toContain('ref-player-');
    expect(serialized).not.toContain('ref-club-');
    expect(serialized).not.toContain('ref-contract-');
    expect(serialized).not.toContain('Reference Player');
    expect(serialized).not.toContain('Reference Club');
  });

  it('is insertion-order stable across reference inputs and audit rows', () => {
    const source = snapshot();
    const reversed: ReferenceSnapshotV1 = {
      ...structuredClone(source),
      clubs: [...source.clubs].reverse(),
      players: [...source.players].reverse(),
      memberships: [...source.memberships].reverse(),
      contracts: [...source.contracts].reverse(),
    };
    expect(
      compile(reversed, [...auditableContracts(reversed)].reverse()),
    ).toEqual(compile(source, auditableContracts(source)));
  });

  it('derives runtime provenance only from the rights-safe league-content hash', () => {
    const seed = compile();
    expect(seed.provenance).toHaveLength(1);
    expect(seed.provenance[0]).toMatchObject({
      sourceKind: 'derived',
      validationStatus: 'verified',
      effectiveAsOf: '2026-08-05',
    });
    expect(seed.provenance[0]?.sourceId).toMatch(
      /^league-content-[0-9a-f]{16}$/,
    );
    expect(seed.provenance[0]?.note).toMatch(
      /^rights-safe league content [0-9a-f]{64}$/,
    );
    expect(JSON.stringify(seed.provenance)).not.toContain('fixture-source');
  });
  it('anchors pre-existing contract rights at the production universe start without inventing a signing date', () => {
    const source = snapshot();
    const audits = auditableContracts(source).map((contract) => {
      const { signedAt: _signedAt, ...auditDetails } = contract.auditDetails;
      void _signedAt;
      return { ...contract, auditDetails };
    });
    const seed = compile(source, audits);
    expect(
      seed.packageCSubstrate?.contracts.every(
        (contract) => contract.signedAt === '2026-08-05',
      ),
    ).toBe(true);
    expect(
      seed.packageCSubstrate?.rights.every(
        (right) => right.effectiveFrom === '2026-08-05',
      ),
    ).toBe(true);
  });
  it('maps the proven August 5 PUP, NFI and international-exempt states without flattening', () => {
    const source = snapshot();
    const altered: ReferenceSnapshotV1 = {
      ...source,
      memberships: source.memberships.map((membership, index) => {
        if (index === 0) return { ...membership, status: fact('pup' as const) };
        if (index === 1) return { ...membership, status: fact('nfi' as const) };
        if (index === 2)
          return { ...membership, status: fact('exempt' as const) };
        return membership;
      }),
    };
    const seed = compile(altered, auditableContracts(altered));
    const memberships = seed.packageCSubstrate?.memberships ?? [];

    expect(
      memberships.filter((membership) => membership.designation === 'pup'),
    ).toHaveLength(1);
    expect(
      memberships.filter((membership) => membership.designation === 'nfi'),
    ).toHaveLength(1);
    expect(
      memberships.filter(
        (membership) => membership.designation === 'international_exempt',
      ),
    ).toHaveLength(1);
    expect(
      memberships
        .filter((membership) => membership.designation !== undefined)
        .every((membership) => membership.status === 'active'),
    ).toBe(true);
  });

  it('still fails closed on a roster status outside the proven production mapping', () => {
    const source = snapshot();
    const altered: ReferenceSnapshotV1 = {
      ...source,
      memberships: source.memberships.map((membership, index) =>
        index === 0
          ? { ...membership, status: fact('suspended' as const) }
          : membership,
      ),
    };
    expect(() => compile(altered, auditableContracts(altered))).toThrow(
      /unsupported roster status/i,
    );
  });

  it('refuses to seed when production readiness is still blocked', () => {
    const source = snapshot();
    const altered: ReferenceSnapshotV1 = {
      ...source,
      clubs: source.clubs.map((club, index) => {
        if (index !== 0) return club;
        const { capAdjustments: _capAdjustments, ...withoutAdjustments } = club;
        void _capAdjustments;
        return withoutAdjustments;
      }),
    };
    expect(() => compile(altered, auditableContracts(altered))).toThrow(
      /club_cap_adjustments_missing/i,
    );
  });
});
