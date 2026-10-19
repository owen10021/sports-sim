import { describe, expect, it } from 'vitest';
import {
  buildPackageFHistoryIndex,
  buildPackageFLeagueWeek,
  buildPackageFRecordsView,
  buildPackageFRivalryHistory,
  buildPackageFSeasonHistory,
  buildPackageFTransactionHistory,
  entityId,
  recordId,
  type FootballGameRecord,
  type FootballWorld,
  type PackageFViewer,
} from '../src/index';
import { NF, SP, newPackageCKernel } from './support/packageCHarness';

const VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};

const game = (
  id: string,
  playedAt: string,
  homeScore: number,
  awayScore: number,
  homeOrganizationId = NF.org,
  awayOrganizationId = SP.org,
): FootballGameRecord =>
  ({
    id: recordId(id),
    fixtureId: recordId(`fixture-${id}`),
    playedAt,
    homeOrganizationId: entityId(homeOrganizationId),
    awayOrganizationId: entityId(awayOrganizationId),
    homeScore,
    awayScore,
    gamePlanSnapshotIds: [recordId(`gps-${id}-a`), recordId(`gps-${id}-b`)],
    playIds: [],
    participationSummary: [],
    statistics: { teams: [], players: [] },
    medicalEpisodeIds: [],
    rngDrawStart: 0,
    rngDrawCount: 0,
    reconciliation: {
      playCount: 0,
      finalPeriod: 4,
      finalClockSecondsRemaining: 0,
      hash: `hash-${id}`,
    },
  }) as FootballGameRecord;

const withGames = (
  world: FootballWorld,
  games: readonly FootballGameRecord[],
): FootballWorld => ({
  ...world,
  football: { ...world.football, games },
});

describe('Package F league and history projections', () => {
  it('builds a public league-week feed from retained facts without leaking rival-private knowledge', () => {
    const base = newPackageCKernel().world;
    const world: FootballWorld = {
      ...withGames(base, [
        game('g1', '2027-02-13', 24, 17),
        game('g2', '2027-02-14', 10, 31),
      ]),
      information: {
        ...base.information,
        beliefs: [
          ...base.information.beliefs,
          {
            id: recordId('belief-rival-private-league'),
            organizationId: SP.org,
            authorPersonId: SP.gm,
            subject: { kind: 'entity', id: entityId(SP.org) },
            assessmentType: 'secret_strategy',
            assessment: { note: 'RIVAL-SECRET-LEAGUE' },
            confidence: 'high',
            evidenceClaimIds: [],
            formedAt: base.simDate,
            supersedesBeliefId: null,
          },
        ],
      },
    };
    const view = buildPackageFLeagueWeek(world, VIEWER);
    expect(view.results).toHaveLength(2);
    expect(JSON.stringify(view)).not.toContain('RIVAL-SECRET-LEAGUE');
    expect(JSON.stringify(view)).not.toMatch(/rngDraw|traceHash|capabilit/i);
  });

  it('pages public transaction facts in stable reverse chronology', () => {
    const base = newPackageCKernel().world;
    const agreements = Array.from({ length: 17 }, (_, index) => ({
      ...base.contracts.agreements[index % base.contracts.agreements.length]!,
      id: recordId(`agreement-page-${String(index).padStart(2, '0')}`),
      signedAt: `2027-01-${String((index % 28) + 1).padStart(2, '0')}`,
    }));
    const world: FootballWorld = {
      ...base,
      contracts: { ...base.contracts, agreements },
    };
    const first = buildPackageFTransactionHistory(world, {
      offset: 0,
      limit: 5,
    });
    const second = buildPackageFTransactionHistory(world, {
      offset: 5,
      limit: 5,
    });
    expect(first.items).toHaveLength(5);
    expect(second.items).toHaveLength(5);
    expect(
      new Set([...first.items, ...second.items].map((item) => item.id)).size,
    ).toBe(10);
    expect(first.total).toBeGreaterThanOrEqual(17);
  });

  it('derives records and rivalry history only from retained game facts', () => {
    const world = withGames(newPackageCKernel().world, [
      game('r1', '2027-09-01', 42, 10),
      game('r2', '2028-09-01', 14, 17),
      game('r3', '2029-09-01', 35, 34),
    ]);
    const records = buildPackageFRecordsView(world);
    expect(records.highestTeamScore?.points).toBe(42);
    expect(records.largestMargin?.margin).toBe(32);
    expect(JSON.stringify(records)).not.toMatch(/award|mvp|hall.of.fame/i);

    const rivalry = buildPackageFRivalryHistory(world, NF.org, SP.org);
    expect(rivalry.meetings).toHaveLength(3);
    expect(
      rivalry.organizationAWins + rivalry.organizationBWins + rivalry.ties,
    ).toBe(3);
  });

  it('indexes only seasons that actually have retained league/history facts', () => {
    const base = newPackageCKernel().world;
    const world = withGames(base, [
      game('index-2026', '2026-10-01', 24, 20),
      game('index-2027', '2027-10-01', 17, 14),
    ]);
    const index = buildPackageFHistoryIndex(world);
    expect(index.seasons.map((item) => item.season)).toEqual(
      expect.arrayContaining([2027, 2026]),
    );
    expect(index.seasons).toEqual(
      [...index.seasons].sort((a, b) => b.season - a.season),
    );
    expect(index.seasons.find((item) => item.season === 2026)?.games).toBe(1);
  });

  it('keeps season history bound to recorded facts from that season', () => {
    const base = newPackageCKernel().world;
    const world = withGames(base, [
      game('s2027', '2027-10-01', 21, 20),
      game('s2028', '2028-10-01', 7, 28),
    ]);
    const view = buildPackageFSeasonHistory(world, 2027);
    expect(view.games.map((item) => item.gameId)).toEqual(['s2027']);
    expect(view.games.some((item) => item.gameId === 's2028')).toBe(false);
  });

  it('preserves both waiver opening and later resolution as separate public history facts', () => {
    const base = newPackageCKernel().world;
    const agreement = base.contracts.agreements.find(
      (item) => item.organizationId === NF.org,
    )!;
    const waiverId = recordId('waiver-history-preserved');
    const world: FootballWorld = {
      ...base,
      roster: {
        ...base.roster,
        waivers: [
          ...base.roster.waivers,
          {
            id: waiverId,
            playerId: agreement.playerId,
            waivingOrganizationId: NF.org,
            contractAgreementId: agreement.id,
            openedAt: '2027-02-01',
            claimDeadline: '2027-02-03',
            status: 'awarded',
            winnerOrganizationId: SP.org,
            resolvedAt: '2027-02-04',
          },
        ],
      },
    };
    const facts = buildPackageFTransactionHistory(world, {
      offset: 0,
      limit: 100,
    }).items.filter((item) => item.sourceRecordId === waiverId);
    expect(facts.map((item) => item.kind)).toEqual([
      'waiver_resolved',
      'waiver_opened',
    ]);
    expect(facts.map((item) => item.date)).toEqual([
      '2027-02-04',
      '2027-02-01',
    ]);
  });

  it('caps current-week material output even when retained history is 20-season sized', () => {
    const base = newPackageCKernel().world;
    const games = Array.from({ length: 400 }, (_, index) => {
      const season = 2008 + Math.floor(index / 20);
      const day = (index % 20) + 1;
      return game(
        `stress-${String(index).padStart(3, '0')}`,
        `${season}-09-${String(day).padStart(2, '0')}`,
        20 + (index % 17),
        10 + (index % 13),
      );
    });
    const world: FootballWorld = {
      ...withGames(base, games),
      simDate: '2027-09-20',
    };
    const week = buildPackageFLeagueWeek(world, VIEWER);
    expect(week.results.length).toBeLessThanOrEqual(20);
    expect(JSON.stringify(week).length).toBeLessThan(20_000);
  });
});
