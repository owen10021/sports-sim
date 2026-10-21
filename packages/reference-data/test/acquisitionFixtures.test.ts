import { describe, expect, it } from 'vitest';
import rosterAnchor from '../data/2026-preseason/roster-anchor-2026-08-15.json';
import datedTransactions from '../data/2026-preseason/transactions-2026-08-06-to-15.json';
import sourceManifest from '../data/2026-preseason/source-manifest.json';

const manifestClubIds = new Set(
  sourceManifest.clubAcquisition.clubs.map((club) => club.referenceClubId),
);

describe('frozen preseason acquisition fixtures', () => {
  it('freezes the complete Aug. 15 Shield-derived roster anchor without duplicate identities', () => {
    expect(rosterAnchor.version).toBe(1);
    expect(rosterAnchor.sourceId).toBe('nflverse-roster-archive-2026-08-15');
    expect(rosterAnchor.effectiveAt).toBe('2026-08-15T15:42:10Z');
    expect(rosterAnchor.players).toHaveLength(2930);

    const ids = rosterAnchor.players.map((player) => player.referencePlayerId);
    expect(new Set(ids).size).toBe(2930);
    expect(
      new Set(rosterAnchor.players.map((player) => player.referenceClubId)),
    ).toEqual(manifestClubIds);

    const membershipCounts = Object.fromEntries(
      ['active', 'reserve', 'exempt', null].map((status) => [
        String(status),
        rosterAnchor.players.filter(
          (player) => player.membershipStatus === status,
        ).length,
      ]),
    );
    expect(membershipCounts).toEqual({
      active: 2852,
      reserve: 47,
      exempt: 28,
      null: 3,
    });

    expect(
      rosterAnchor.players.filter((player) => player.rawStatus === 'CUT'),
    ).toHaveLength(3);
    expect(
      rosterAnchor.players
        .filter((player) => player.rawStatus === 'CUT')
        .every((player) => player.membershipStatus === null),
    ).toBe(true);
  });

  it('preserves exact upstream reserve/status codes alongside generalized replay status', () => {
    const reserveRows = rosterAnchor.players.filter(
      (player) => player.membershipStatus === 'reserve',
    );
    expect(reserveRows.length).toBeGreaterThan(0);
    expect(
      reserveRows.every(
        (player) =>
          typeof player.rawStatusDescriptionAbbr === 'string' &&
          player.rawStatusDescriptionAbbr.length > 0,
      ),
    ).toBe(true);
  });

  it('freezes the full Aug. 6-15 dated transaction window with deterministic unique record IDs', () => {
    expect(datedTransactions.version).toBe(1);
    expect(datedTransactions.records).toHaveLength(129);
    expect(datedTransactions.range).toEqual({
      startDate: '2026-08-06',
      endDate: '2026-08-15',
    });

    const ids = datedTransactions.records.map(
      (record) => record.transactionRecordId,
    );
    expect(new Set(ids).size).toBe(129);
    expect(
      datedTransactions.records.every((record) =>
        manifestClubIds.has(record.referenceClubId),
      ),
    ).toBe(true);
    expect(
      datedTransactions.records.every(
        (record) =>
          record.effectiveAt >= '2026-08-06T00:00:00Z' &&
          record.effectiveAt <= '2026-08-15T23:59:59Z',
      ),
    ).toBe(true);
  });

  it('retains the raw source descriptions needed for deterministic grammar replay', () => {
    expect(
      datedTransactions.records.some((record) =>
        record.description.includes(
          'Colton Dowell off waives from San Francisco',
        ),
      ),
    ).toBe(true);
    expect(
      datedTransactions.records.some((record) =>
        record.description.includes('Jahlani Taval'),
      ),
    ).toBe(true);
  });
});
