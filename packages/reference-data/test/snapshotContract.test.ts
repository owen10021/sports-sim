import { describe, expect, it } from 'vitest';
import {
  PRESEASON_REFERENCE_CUTOFF,
  PRESEASON_REFERENCE_TIME_ZONE,
  hashReferenceSnapshot,
  parseReferenceSnapshotV1,
} from '../src/index';

const source = (
  id: string,
  effectiveAt: string = PRESEASON_REFERENCE_CUTOFF,
) => ({
  sourceId: id,
  kind: 'official_league',
  locator: `https://example.invalid/${id}`,
  retrievedAt: '2026-10-20T12:00:00Z',
  effectiveAt,
});

const fact = <T>(
  value: T,
  sourceId: string,
  effectiveAt: string = PRESEASON_REFERENCE_CUTOFF,
) => ({
  value,
  effectiveAt,
  sourceIds: [sourceId],
});

const completeSnapshot = () => {
  const clubs = Array.from({ length: 32 }, (_, index) => {
    const slot = index + 1;
    return {
      referenceClubId: `club-${slot}`,
      slot,
      displayName: fact(`Reference Club ${slot}`, 'league-roster'),
    };
  });

  return {
    schemaVersion: 1,
    snapshotId: 'nfl-2026-preseason-2026-08-05-v1',
    effectiveAt: String(PRESEASON_REFERENCE_CUTOFF),
    timeZone: PRESEASON_REFERENCE_TIME_ZONE,
    normalizedDataSchemaVersion: 'reference-snapshot-v1',
    importerVersion: 'r2a-reference-importer-v1',
    sourceManifest: {
      version: 1,
      sources: [source('league-roster'), source('contract-source')],
    },
    clubs,
    players: [
      {
        referencePlayerId: 'player-1',
        displayName: fact('Reference Player One', 'league-roster'),
        position: fact('QB', 'league-roster'),
        dateOfBirth: fact('2002-01-01', 'league-roster'),
        experienceSeasons: fact(2, 'league-roster'),
        heightInches: fact(76, 'league-roster'),
        weightPounds: fact(225, 'league-roster'),
        contractId: 'contract-1',
      },
    ],
    memberships: [
      {
        playerId: 'player-1',
        clubId: 'club-1',
        status: fact('active', 'league-roster'),
      },
    ],
    contracts: [
      {
        referenceContractId: 'contract-1',
        playerId: 'player-1',
        clubId: 'club-1',
        startSeason: fact(2025, 'contract-source'),
        endSeason: fact(2028, 'contract-source'),
        baseSalaryBySeason: fact(
          [
            { season: 2026, amount: 1_500_000 },
            { season: 2027, amount: 1_750_000 },
          ],
          'contract-source',
        ),
        signingBonus: fact(2_000_000, 'contract-source'),
        guaranteedAmount: fact(3_000_000, 'contract-source'),
      },
    ],
  };
};

describe('ReferenceSnapshotV1 contract', () => {
  it('accepts the exact August 5, 2026 preseason cutoff and 32 unique club slots', () => {
    const parsed = parseReferenceSnapshotV1(completeSnapshot());

    expect(parsed.effectiveAt).toBe('2026-08-05T23:59:59-04:00');
    expect(parsed.timeZone).toBe('America/New_York');
    expect(parsed.clubs).toHaveLength(32);
    expect(new Set(parsed.clubs.map((club) => club.slot)).size).toBe(32);
  });

  it('accepts practice-squad and practice-squad reserve membership statuses', () => {
    const practiceSquad = completeSnapshot();
    practiceSquad.memberships[0]!.status.value = 'practice_squad';
    expect(
      parseReferenceSnapshotV1(practiceSquad).memberships[0]!.status.value,
    ).toBe('practice_squad');

    const practiceSquadReserve = completeSnapshot();
    practiceSquadReserve.memberships[0]!.status.value =
      'practice_squad_reserve';
    expect(
      parseReferenceSnapshotV1(practiceSquadReserve).memberships[0]!.status
        .value,
    ).toBe('practice_squad_reserve');
  });

  it('rejects snapshots that move the canonical cutoff', () => {
    const snapshot = completeSnapshot();
    snapshot.effectiveAt = '2026-08-06T00:00:00-04:00';

    expect(() => parseReferenceSnapshotV1(snapshot)).toThrow(/cutoff/i);
  });

  it('rejects incomplete or duplicate 32-club slot coverage', () => {
    const incomplete = completeSnapshot();
    incomplete.clubs.pop();
    expect(() => parseReferenceSnapshotV1(incomplete)).toThrow(/32.*club/i);

    const duplicate = completeSnapshot();
    duplicate.clubs[31] = { ...duplicate.clubs[31]!, slot: 1 };
    expect(() => parseReferenceSnapshotV1(duplicate)).toThrow(/club slot/i);
  });

  it('requires provenance on every material fact', () => {
    const snapshot = completeSnapshot();
    snapshot.players[0]!.position.sourceIds = [];

    expect(() => parseReferenceSnapshotV1(snapshot)).toThrow(
      /provenance|source/i,
    );
  });

  it('rejects material facts effective after the cutoff', () => {
    const snapshot = completeSnapshot();
    snapshot.memberships[0]!.status.effectiveAt = '2026-08-06T00:00:00-04:00';

    expect(() => parseReferenceSnapshotV1(snapshot)).toThrow(/after.*cutoff/i);
  });

  it('rejects duplicate player membership at the snapshot instant', () => {
    const snapshot = completeSnapshot();
    snapshot.memberships.push({
      playerId: 'player-1',
      clubId: 'club-2',
      status: fact('active', 'league-roster'),
    });

    expect(() => parseReferenceSnapshotV1(snapshot)).toThrow(
      /duplicate.*membership/i,
    );
  });

  it('preserves sourced player service/origin facts and club cap adjustments in the canonical hash', () => {
    const enriched = completeSnapshot() as any;
    enriched.players[0].creditedSeasons = fact(2, 'league-roster');
    enriched.players[0].accruedSeasons = fact(2, 'league-roster');
    enriched.players[0].leagueEntry = fact(
      { kind: 'drafted', draftSeason: 2024, round: 1 },
      'league-roster',
    );
    enriched.clubs[0].capAdjustments = fact(
      [
        {
          adjustmentId: 'club-1-carryover-2026',
          season: 2026,
          direction: 'credit',
          amount: 1_250_000,
          kind: 'carryover',
          reason: '2025 carryover',
        },
      ],
      'contract-source',
    );

    const parsed = parseReferenceSnapshotV1(enriched);
    expect(parsed.players[0]).toMatchObject({
      creditedSeasons: { value: 2, sourceIds: ['league-roster'] },
      accruedSeasons: { value: 2, sourceIds: ['league-roster'] },
      leagueEntry: {
        value: { kind: 'drafted', draftSeason: 2024, round: 1 },
        sourceIds: ['league-roster'],
      },
    });
    expect(parsed.clubs[0]!.capAdjustments?.value).toEqual([
      {
        adjustmentId: 'club-1-carryover-2026',
        season: 2026,
        direction: 'credit',
        amount: 1_250_000,
        kind: 'carryover',
        reason: '2025 carryover',
      },
    ]);

    const changed = structuredClone(enriched);
    changed.clubs[0].capAdjustments.value[0].amount += 1;
    expect(hashReferenceSnapshot(parseReferenceSnapshotV1(changed))).not.toBe(
      hashReferenceSnapshot(parsed),
    );
  });

  it('keeps service/cap acquisition fields optional at parse time so older normalized snapshots remain readable', () => {
    const parsed = parseReferenceSnapshotV1(completeSnapshot());
    expect(parsed.players[0]!.creditedSeasons).toBeUndefined();
    expect(parsed.players[0]!.accruedSeasons).toBeUndefined();
    expect(parsed.players[0]!.leagueEntry).toBeUndefined();
    expect(
      parsed.clubs.every((club) => club.capAdjustments === undefined),
    ).toBe(true);
  });

  it('hashes canonical snapshot content stably regardless of object key insertion order', () => {
    const parsed = parseReferenceSnapshotV1(completeSnapshot());
    const reordered = {
      contracts: parsed.contracts,
      memberships: parsed.memberships,
      players: parsed.players,
      clubs: parsed.clubs,
      sourceManifest: parsed.sourceManifest,
      importerVersion: parsed.importerVersion,
      normalizedDataSchemaVersion: parsed.normalizedDataSchemaVersion,
      timeZone: parsed.timeZone,
      effectiveAt: parsed.effectiveAt,
      snapshotId: parsed.snapshotId,
      schemaVersion: parsed.schemaVersion,
    };

    expect(hashReferenceSnapshot(parsed)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashReferenceSnapshot(reordered as typeof parsed)).toBe(
      hashReferenceSnapshot(parsed),
    );
  });
});
