import type { EntityId, RecordId } from './ids';
import type { FootballGameRecord, FootballFixture } from './football';
import type { FootballWorld } from './world';
import {
  compareText,
  packageFReadMeta,
  publicEntityName,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';

export interface PackageFGameResultView {
  readonly gameId: RecordId;
  readonly playedAt: string;
  readonly homeOrganizationId: EntityId;
  readonly homeOrganizationName: string;
  readonly awayOrganizationId: EntityId;
  readonly awayOrganizationName: string;
  readonly homeScore: number;
  readonly awayScore: number;
}

export interface PackageFUpcomingFixtureView {
  readonly fixtureId: RecordId;
  readonly fixtureDate: string;
  readonly homeOrganizationId: EntityId;
  readonly homeOrganizationName: string;
  readonly awayOrganizationId: EntityId;
  readonly awayOrganizationName: string;
}

export interface PackageFLeagueWeekView {
  readonly meta: PackageFReadMeta;
  readonly results: readonly PackageFGameResultView[];
  readonly upcoming: readonly PackageFUpcomingFixtureView[];
  readonly transactions: readonly PackageFTransactionFact[];
}

export type PackageFTransactionKind =
  | 'contract_signed'
  | 'contract_terminated'
  | 'waiver_opened'
  | 'waiver_resolved'
  | 'draft_selection'
  | 'trade_executed';

export interface PackageFTransactionFact {
  readonly id: string;
  readonly kind: PackageFTransactionKind;
  readonly date: string;
  readonly organizationIds: readonly EntityId[];
  readonly playerIds: readonly EntityId[];
  readonly sourceRecordId: RecordId;
}

export interface PackageFTransactionHistoryView {
  readonly offset: number;
  readonly limit: number;
  readonly total: number;
  readonly items: readonly PackageFTransactionFact[];
}

export interface PackageFHistorySeasonSummary {
  readonly season: number;
  readonly games: number;
  readonly transactions: number;
  readonly draftSelections: number;
  readonly staffRoleChanges: number;
}

export interface PackageFHistoryIndexView {
  readonly seasons: readonly PackageFHistorySeasonSummary[];
}

export interface PackageFRecordGameRef {
  readonly gameId: RecordId;
  readonly playedAt: string;
  readonly organizationId: EntityId;
  readonly opponentOrganizationId: EntityId;
}

export interface PackageFHighestTeamScoreRecord extends PackageFRecordGameRef {
  readonly points: number;
}

export interface PackageFLargestMarginRecord extends PackageFRecordGameRef {
  readonly margin: number;
}

export interface PackageFRecordsView {
  readonly highestTeamScore: PackageFHighestTeamScoreRecord | null;
  readonly largestMargin: PackageFLargestMarginRecord | null;
  readonly gamesRecorded: number;
}

export interface PackageFSeasonHistoryView {
  readonly season: number;
  readonly games: readonly PackageFGameResultView[];
  readonly draftSelections: readonly {
    readonly selectionId: RecordId;
    readonly pickId: RecordId;
    readonly organizationId: EntityId;
    readonly playerId: EntityId;
    readonly selectedAt: string;
  }[];
  readonly transactions: readonly PackageFTransactionFact[];
  readonly staffRoleEpisodes: readonly {
    readonly roleId: RecordId;
    readonly personId: EntityId;
    readonly organizationId: EntityId;
    readonly role: string;
    readonly title: string;
    readonly startDate: string;
    readonly endDate: string | null;
  }[];
}

export interface PackageFRivalryHistoryView {
  readonly organizationAId: EntityId;
  readonly organizationBId: EntityId;
  readonly meetings: readonly PackageFGameResultView[];
  readonly organizationAWins: number;
  readonly organizationBWins: number;
  readonly ties: number;
  readonly organizationAPoints: number;
  readonly organizationBPoints: number;
}

const gameView = (
  world: FootballWorld,
  game: FootballGameRecord,
): PackageFGameResultView => ({
  gameId: game.id,
  playedAt: game.playedAt,
  homeOrganizationId: game.homeOrganizationId,
  homeOrganizationName: publicEntityName(world, game.homeOrganizationId),
  awayOrganizationId: game.awayOrganizationId,
  awayOrganizationName: publicEntityName(world, game.awayOrganizationId),
  homeScore: game.homeScore,
  awayScore: game.awayScore,
});

const fixtureView = (
  world: FootballWorld,
  fixture: FootballFixture,
): PackageFUpcomingFixtureView => ({
  fixtureId: fixture.id,
  fixtureDate: fixture.fixtureDate,
  homeOrganizationId: fixture.homeOrganizationId,
  homeOrganizationName: publicEntityName(world, fixture.homeOrganizationId),
  awayOrganizationId: fixture.awayOrganizationId,
  awayOrganizationName: publicEntityName(world, fixture.awayOrganizationId),
});

const transactionFacts = (world: FootballWorld): PackageFTransactionFact[] => {
  const facts: PackageFTransactionFact[] = [];
  for (const agreement of world.contracts.agreements) {
    facts.push({
      id: `contract_signed:${agreement.id}`,
      kind: 'contract_signed',
      date: agreement.signedAt,
      organizationIds: [agreement.organizationId],
      playerIds: [agreement.playerId],
      sourceRecordId: agreement.id,
    });
  }
  for (const termination of world.contracts.terminations) {
    facts.push({
      id: `contract_terminated:${termination.id}`,
      kind: 'contract_terminated',
      date: termination.terminatedAt,
      organizationIds: [termination.organizationId],
      playerIds: [termination.playerId],
      sourceRecordId: termination.id,
    });
  }
  for (const waiver of world.roster.waivers) {
    facts.push({
      id: `waiver_opened:${waiver.id}`,
      kind: 'waiver_opened',
      date: waiver.openedAt,
      organizationIds: [waiver.waivingOrganizationId],
      playerIds: [waiver.playerId],
      sourceRecordId: waiver.id,
    });
    if (waiver.resolvedAt !== null) {
      facts.push({
        id: `waiver_resolved:${waiver.id}`,
        kind: 'waiver_resolved',
        date: waiver.resolvedAt,
        organizationIds:
          waiver.winnerOrganizationId === null
            ? [waiver.waivingOrganizationId]
            : [waiver.waivingOrganizationId, waiver.winnerOrganizationId],
        playerIds: [waiver.playerId],
        sourceRecordId: waiver.id,
      });
    }
  }
  for (const selection of world.draft.selections) {
    facts.push({
      id: `draft_selection:${selection.id}`,
      kind: 'draft_selection',
      date: selection.selectedAt,
      organizationIds: [selection.organizationId],
      playerIds: [selection.playerId],
      sourceRecordId: selection.id,
    });
  }
  for (const offer of world.market.tradeOffers) {
    if (offer.status !== 'executed') continue;
    const playerIds = offer.package.assetsFromA
      .concat(offer.package.assetsFromB)
      .flatMap((asset) =>
        asset.kind === 'player_rights' ? [asset.playerId] : [],
      );
    facts.push({
      id: `trade_executed:${offer.id}:${offer.revision}`,
      kind: 'trade_executed',
      date: offer.createdAt,
      organizationIds: [
        offer.proposerOrganizationId,
        offer.counterpartyOrganizationId,
      ],
      playerIds: [...new Set(playerIds)].sort(compareText),
      sourceRecordId: offer.id,
    });
  }
  return facts.sort(
    (a, b) =>
      compareText(b.date, a.date) ||
      compareText(a.kind, b.kind) ||
      compareText(a.id, b.id),
  );
};

const yearOf = (date: string): number | null => {
  const year = Number(date.slice(0, 4));
  return Number.isSafeInteger(year) && year >= 1 ? year : null;
};

export const buildPackageFHistoryIndex = (
  world: FootballWorld,
): PackageFHistoryIndexView => {
  const currentYear = yearOf(world.simDate) ?? Number.MAX_SAFE_INTEGER;
  const seasons = new Map<number, PackageFHistorySeasonSummary>();
  const ensure = (season: number): PackageFHistorySeasonSummary => {
    const existing = seasons.get(season);
    if (existing !== undefined) return existing;
    const created: PackageFHistorySeasonSummary = {
      season,
      games: 0,
      transactions: 0,
      draftSelections: 0,
      staffRoleChanges: 0,
    };
    seasons.set(season, created);
    return created;
  };
  const add = (
    season: number | null,
    field: keyof Omit<PackageFHistorySeasonSummary, 'season'>,
  ) => {
    if (season === null || season > currentYear) return;
    const current = ensure(season);
    seasons.set(season, { ...current, [field]: current[field] + 1 });
  };

  for (const game of world.football.games)
    if (game.playedAt <= world.simDate) add(yearOf(game.playedAt), 'games');
  for (const fact of transactionFacts(world))
    if (fact.date <= world.simDate) add(yearOf(fact.date), 'transactions');
  for (const selection of world.draft.selections)
    if (selection.selectedAt <= world.simDate)
      add(yearOf(selection.selectedAt), 'draftSelections');
  for (const role of world.people.roleEpisodes) {
    if (role.startDate <= world.simDate)
      add(yearOf(role.startDate), 'staffRoleChanges');
    if (role.endDate !== null && role.endDate <= world.simDate)
      add(yearOf(role.endDate), 'staffRoleChanges');
  }
  return {
    seasons: [...seasons.values()].sort((a, b) => b.season - a.season),
  };
};

export const buildPackageFTransactionHistory = (
  world: FootballWorld,
  paging: { readonly offset: number; readonly limit: number },
): PackageFTransactionHistoryView => {
  const offset =
    Number.isSafeInteger(paging.offset) && paging.offset >= 0
      ? paging.offset
      : 0;
  const limit =
    Number.isSafeInteger(paging.limit) && paging.limit > 0
      ? Math.min(paging.limit, 100)
      : 25;
  const items = transactionFacts(world);
  return {
    offset,
    limit,
    total: items.length,
    items: items.slice(offset, offset + limit),
  };
};

export const buildPackageFLeagueWeek = (
  world: FootballWorld,
  viewer: PackageFViewer,
): PackageFLeagueWeekView => {
  const meta = packageFReadMeta(world, viewer);
  const results = world.football.games
    .filter((game) => game.playedAt <= world.simDate)
    .slice()
    .sort(
      (a, b) => compareText(b.playedAt, a.playedAt) || compareText(b.id, a.id),
    )
    .slice(0, 20)
    .map((game) => gameView(world, game));
  const upcoming = world.football.fixtures
    .filter(
      (fixture) =>
        fixture.status === 'scheduled' && fixture.fixtureDate >= world.simDate,
    )
    .slice()
    .sort(
      (a, b) =>
        compareText(a.fixtureDate, b.fixtureDate) || compareText(a.id, b.id),
    )
    .slice(0, 20)
    .map((fixture) => fixtureView(world, fixture));
  return {
    meta,
    results,
    upcoming,
    transactions: transactionFacts(world)
      .filter((item) => item.date <= world.simDate)
      .slice(0, 20),
  };
};

export const buildPackageFRecordsView = (
  world: FootballWorld,
): PackageFRecordsView => {
  let highestTeamScore: PackageFHighestTeamScoreRecord | null = null;
  let largestMargin: PackageFLargestMarginRecord | null = null;
  for (const game of world.football.games) {
    const homeRecord: PackageFHighestTeamScoreRecord = {
      gameId: game.id,
      playedAt: game.playedAt,
      organizationId: game.homeOrganizationId,
      opponentOrganizationId: game.awayOrganizationId,
      points: game.homeScore,
    };
    const awayRecord: PackageFHighestTeamScoreRecord = {
      gameId: game.id,
      playedAt: game.playedAt,
      organizationId: game.awayOrganizationId,
      opponentOrganizationId: game.homeOrganizationId,
      points: game.awayScore,
    };
    for (const candidate of [homeRecord, awayRecord])
      if (
        highestTeamScore === null ||
        candidate.points > highestTeamScore.points ||
        (candidate.points === highestTeamScore.points &&
          compareText(candidate.gameId, highestTeamScore.gameId) < 0)
      )
        highestTeamScore = candidate;

    const homeWon = game.homeScore >= game.awayScore;
    const marginRecord: PackageFLargestMarginRecord = {
      gameId: game.id,
      playedAt: game.playedAt,
      organizationId: homeWon
        ? game.homeOrganizationId
        : game.awayOrganizationId,
      opponentOrganizationId: homeWon
        ? game.awayOrganizationId
        : game.homeOrganizationId,
      margin: Math.abs(game.homeScore - game.awayScore),
    };
    if (
      largestMargin === null ||
      marginRecord.margin > largestMargin.margin ||
      (marginRecord.margin === largestMargin.margin &&
        compareText(marginRecord.gameId, largestMargin.gameId) < 0)
    )
      largestMargin = marginRecord;
  }
  return {
    highestTeamScore,
    largestMargin,
    gamesRecorded: world.football.games.length,
  };
};

export const buildPackageFSeasonHistory = (
  world: FootballWorld,
  season: number,
): PackageFSeasonHistoryView => {
  const prefix = `${season}-`;
  const pickIds = new Set(
    world.draft.picks
      .filter((pick) => pick.season === season)
      .map((pick) => pick.id),
  );
  return {
    season,
    games: world.football.games
      .filter((game) => game.playedAt.startsWith(prefix))
      .slice()
      .sort(
        (a, b) =>
          compareText(a.playedAt, b.playedAt) || compareText(a.id, b.id),
      )
      .map((game) => gameView(world, game)),
    draftSelections: world.draft.selections
      .filter((selection) => pickIds.has(selection.pickId))
      .map((selection) => ({
        selectionId: selection.id,
        pickId: selection.pickId,
        organizationId: selection.organizationId,
        playerId: selection.playerId,
        selectedAt: selection.selectedAt,
      }))
      .sort(
        (a, b) =>
          compareText(a.selectedAt, b.selectedAt) ||
          compareText(a.selectionId, b.selectionId),
      ),
    transactions: transactionFacts(world).filter((item) =>
      item.date.startsWith(prefix),
    ),
    staffRoleEpisodes: world.people.roleEpisodes
      .filter(
        (role) =>
          role.startDate.startsWith(prefix) ||
          (role.endDate !== null && role.endDate.startsWith(prefix)) ||
          (role.startDate < `${season}-01-01` &&
            (role.endDate === null || role.endDate >= `${season}-01-01`)),
      )
      .map((role) => ({
        roleId: role.id,
        personId: role.personId,
        organizationId: role.organizationId,
        role: role.role,
        title: role.title,
        startDate: role.startDate,
        endDate: role.endDate,
      }))
      .sort(
        (a, b) =>
          compareText(a.startDate, b.startDate) ||
          compareText(a.roleId, b.roleId),
      ),
  };
};

export const buildPackageFRivalryHistory = (
  world: FootballWorld,
  organizationAId: EntityId,
  organizationBId: EntityId,
): PackageFRivalryHistoryView => {
  const games = world.football.games
    .filter(
      (game) =>
        (game.homeOrganizationId === organizationAId &&
          game.awayOrganizationId === organizationBId) ||
        (game.homeOrganizationId === organizationBId &&
          game.awayOrganizationId === organizationAId),
    )
    .slice()
    .sort(
      (a, b) => compareText(a.playedAt, b.playedAt) || compareText(a.id, b.id),
    );
  let organizationAWins = 0;
  let organizationBWins = 0;
  let ties = 0;
  let organizationAPoints = 0;
  let organizationBPoints = 0;
  for (const game of games) {
    const aHome = game.homeOrganizationId === organizationAId;
    const aPoints = aHome ? game.homeScore : game.awayScore;
    const bPoints = aHome ? game.awayScore : game.homeScore;
    organizationAPoints += aPoints;
    organizationBPoints += bPoints;
    if (aPoints > bPoints) organizationAWins += 1;
    else if (bPoints > aPoints) organizationBWins += 1;
    else ties += 1;
  }
  return {
    organizationAId,
    organizationBId,
    meetings: games.map((game) => gameView(world, game)),
    organizationAWins,
    organizationBWins,
    ties,
    organizationAPoints,
    organizationBPoints,
  };
};
