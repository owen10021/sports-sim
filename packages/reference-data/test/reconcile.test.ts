import { describe, expect, it } from 'vitest';
import {
  reconcileReferenceFacts,
  type ReferenceReconciliationFact,
} from '../src/reconcile';
import {
  replayMembershipToCutoff,
  type HistoricalMembership,
  type MembershipTransaction,
} from '../src/transactionReplay';
import { parsePreseasonAcquisitionSourceManifestV1 } from '../src/sourceManifest';
import sourceManifestJson from '../data/2026-preseason/source-manifest.json';

const fact = (
  factId: string,
  subjectId: string,
  field: string,
  value: unknown,
  sourceId: string,
  effectiveAt = '2026-08-05T12:00:00-04:00',
): ReferenceReconciliationFact => ({
  factId,
  subjectId,
  field,
  value,
  sourceId,
  effectiveAt,
});

const membership = (
  playerId: string,
  clubId: string,
  status: HistoricalMembership['status'] = 'active',
): HistoricalMembership => ({
  playerId,
  clubId,
  status,
  sourceIds: ['initial-roster'],
});

const tx = (
  transactionId: string,
  playerId: string,
  effectiveDate: string,
  sourceOrder: number,
  next: MembershipTransaction['next'],
): MembershipTransaction => ({
  transactionId,
  playerId,
  effectiveDate,
  sourceOrder,
  next,
  sourceId: 'nfl-transactions',
});

describe('reference fact reconciliation', () => {
  it('keeps conflicting club membership unresolved instead of picking a source', () => {
    const report = reconcileReferenceFacts([
      fact('f1', 'player-1', 'clubId', 'club-buffalo', 'nfl-transactions'),
      fact('f2', 'player-1', 'clubId', 'club-miami', 'club-roster'),
    ]);

    expect(report.resolved).toEqual([]);
    expect(report.unresolved).toHaveLength(1);
    expect(report.unresolved[0]).toMatchObject({
      subjectId: 'player-1',
      field: 'clubId',
      rationale: 'conflicting_values_require_explicit_resolution',
    });
    expect(report.unresolved[0]!.candidates).toEqual([
      { value: 'club-buffalo', sourceIds: ['nfl-transactions'] },
      { value: 'club-miami', sourceIds: ['club-roster'] },
    ]);
  });

  it('keeps conflicting roster status unresolved with both source families attached', () => {
    const report = reconcileReferenceFacts([
      fact('f1', 'player-2', 'status', 'active', 'official-club'),
      fact('f2', 'player-2', 'status', 'reserve', 'nfl-reserve-list'),
    ]);

    expect(report.unresolved[0]).toMatchObject({
      subjectId: 'player-2',
      field: 'status',
      sourceIds: ['nfl-reserve-list', 'official-club'],
      rationale: 'conflicting_values_require_explicit_resolution',
    });
  });

  it('collapses exact duplicate source facts without manufacturing a conflict', () => {
    const duplicate = fact('f1', 'player-3', 'status', 'active', 'nfl-roster');
    const report = reconcileReferenceFacts([
      duplicate,
      { ...duplicate, factId: 'f2' },
    ]);

    expect(report.unresolved).toEqual([]);
    expect(report.resolved).toEqual([
      expect.objectContaining({
        subjectId: 'player-3',
        field: 'status',
        value: 'active',
        sourceIds: ['nfl-roster'],
        rationale: 'duplicate_source_fact_collapsed',
      }),
    ]);
  });

  it('is deterministic regardless of fact insertion order', () => {
    const facts = [
      fact('f3', 'player-b', 'status', 'active', 'source-b'),
      fact('f1', 'player-a', 'clubId', 'club-a', 'source-a'),
      fact('f2', 'player-a', 'clubId', 'club-a', 'source-b'),
    ];

    expect(reconcileReferenceFacts(facts)).toEqual(
      reconcileReferenceFacts([...facts].reverse()),
    );
  });

  it('surfaces an unresolved material conflict with every candidate and source id', () => {
    const report = reconcileReferenceFacts([
      fact('f1', 'player-4', 'dateOfBirth', '2000-01-02', 'official-club'),
      fact('f2', 'player-4', 'dateOfBirth', '2000-01-03', 'stat-reference'),
      fact('f3', 'player-4', 'dateOfBirth', '2000-01-03', 'second-reference'),
    ]);

    expect(report.hasUnresolvedMaterialConflicts).toBe(true);
    expect(report.unresolved[0]!.sourceIds).toEqual([
      'official-club',
      'second-reference',
      'stat-reference',
    ]);
    expect(report.unresolved[0]!.candidates).toHaveLength(2);
  });
});

describe('historical membership replay to the August 5 cutoff', () => {
  it('applies same-day transactions in explicit source order', () => {
    const state = replayMembershipToCutoff(
      [membership('player-1', 'club-a')],
      [
        tx('tx-release', 'player-1', '2026-08-05', 10, null),
        tx('tx-sign', 'player-1', '2026-08-05', 20, {
          clubId: 'club-b',
          status: 'active',
        }),
      ],
      '2026-08-05T23:59:59-04:00',
    );

    expect(state.memberships).toEqual([
      expect.objectContaining({
        playerId: 'player-1',
        clubId: 'club-b',
        status: 'active',
      }),
    ]);
    expect(state.appliedTransactionIds).toEqual(['tx-release', 'tx-sign']);
  });

  it('ignores and reports moves after the cutoff instead of leaking future roster state', () => {
    const state = replayMembershipToCutoff(
      [membership('player-1', 'club-a')],
      [
        tx('tx-after', 'player-1', '2026-08-06', 1, {
          clubId: 'club-b',
          status: 'active',
        }),
      ],
      '2026-08-05T23:59:59-04:00',
    );

    expect(state.memberships[0]!.clubId).toBe('club-a');
    expect(state.appliedTransactionIds).toEqual([]);
    expect(state.ignoredPostCutoffTransactionIds).toEqual(['tx-after']);
  });

  it('replays status changes without inventing a club transfer', () => {
    const state = replayMembershipToCutoff(
      [membership('player-2', 'club-a')],
      [
        tx('tx-reserve', 'player-2', '2026-08-05', 1, {
          clubId: 'club-a',
          status: 'reserve',
        }),
      ],
      '2026-08-05T23:59:59-04:00',
    );

    expect(state.memberships[0]).toMatchObject({
      playerId: 'player-2',
      clubId: 'club-a',
      status: 'reserve',
      sourceIds: ['initial-roster', 'nfl-transactions'],
    });
  });

  it('refuses ambiguous same-player same-day ordering rather than breaking ties arbitrarily', () => {
    expect(() =>
      replayMembershipToCutoff(
        [membership('player-3', 'club-a')],
        [
          tx('tx-a', 'player-3', '2026-08-05', 7, null),
          tx('tx-b', 'player-3', '2026-08-05', 7, {
            clubId: 'club-b',
            status: 'active',
          }),
        ],
        '2026-08-05T23:59:59-04:00',
      ),
    ).toThrow(/ambiguous.*order/i);
  });

  it('is deterministic regardless of transaction insertion order', () => {
    const initial = [membership('player-1', 'club-a')];
    const transactions = [
      tx('tx-2', 'player-1', '2026-08-05', 2, {
        clubId: 'club-b',
        status: 'reserve',
      }),
      tx('tx-1', 'player-1', '2026-08-05', 1, null),
    ];

    expect(
      replayMembershipToCutoff(
        initial,
        transactions,
        '2026-08-05T23:59:59-04:00',
      ),
    ).toEqual(
      replayMembershipToCutoff(
        initial,
        [...transactions].reverse(),
        '2026-08-05T23:59:59-04:00',
      ),
    );
  });
});

describe('preseason acquisition source manifest', () => {
  it('pins official league calendar and transaction categories plus a contract cross-check', () => {
    const manifest =
      parsePreseasonAcquisitionSourceManifestV1(sourceManifestJson);
    expect(manifest.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(
      manifest.sources.some(
        (source) =>
          source.role === 'league_calendar' &&
          source.kind === 'official_league',
      ),
    ).toBe(true);
    expect(
      manifest.sources
        .filter((source) => source.role === 'league_transactions')
        .map((source) => source.transactionCategory)
        .sort(),
    ).toEqual(
      ['reserve_list', 'signings', 'terminations', 'trades', 'waivers'].sort(),
    );
    expect(
      manifest.sources.some(
        (source) =>
          source.role === 'contract_cross_check' &&
          source.kind === 'contract_reference',
      ),
    ).toBe(true);
  });

  it('declares all 32 reference clubs before player acquisition begins', () => {
    const manifest =
      parsePreseasonAcquisitionSourceManifestV1(sourceManifestJson);
    expect(manifest.clubAcquisition.clubs).toHaveLength(32);
    expect(
      new Set(
        manifest.clubAcquisition.clubs.map((club) => club.referenceClubId),
      ).size,
    ).toBe(32);
    expect(
      manifest.clubAcquisition.clubs.every(
        (club) =>
          club.leagueTransactionSourceIds.length === 5 &&
          club.officialClubLocator.startsWith('https://'),
      ),
    ).toBe(true);
  });
  it('rejects a manifest that tries to use a current roster page as historical cutoff proof', () => {
    const bad = structuredClone(sourceManifestJson) as Record<
      string,
      unknown
    > & {
      sources: Array<Record<string, unknown>>;
    };
    bad.sources.push({
      sourceId: 'bad-current-roster',
      role: 'current_roster',
      kind: 'official_club',
      locator: 'https://example.test/current-roster',
      retrievedAt: '2026-10-20T17:00:00-04:00',
      effectiveAt: '2026-10-20T17:00:00-04:00',
    });
    expect(() => parsePreseasonAcquisitionSourceManifestV1(bad)).toThrow(
      /current roster|historical/i,
    );
  });
});
