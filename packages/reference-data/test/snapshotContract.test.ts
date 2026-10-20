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
