import type { EventSpec } from './commandRouter';
import {
  type FootballGameRecord,
  type FootballState,
  type GameState,
} from './football';
import {
  createFootballObservationClaims,
  defaultFootballObserver,
  type FootballObservationInput,
} from './footballEvidence';
import { deriveGameStatistics, reconcileFinalGame } from './footballStats';
import { hashCanonical } from './hash';
import type { EntityId } from './ids';
import type { LeagueRulesetManifest } from './ruleset';
import { createInitialGameSession } from './gameSession';
import {
  resolveGameSegmentChange,
  GameSegmentResolutionError,
  type GameSegmentPlayDraft,
} from './gameSegmentResolver';
import type { FootballWorld } from './world';

export class FootballGameResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FootballGameResolutionError';
  }
}

export interface CompleteGamePlayDraft extends GameSegmentPlayDraft {}

export interface CompleteGameDraft {
  readonly gameRecord: FootballGameRecord;
  readonly plays: readonly CompleteGamePlayDraft[];
  readonly finalState: GameState;
  readonly rngDrawStart: number;
  readonly rngDrawCount: number;
}

export interface ScheduledGameChange {
  readonly nextWorld: FootballWorld;
  readonly eventSpecs: readonly EventSpec[];
  readonly gameDraft: CompleteGameDraft;
}

const fail = (message: string): never => {
  throw new FootballGameResolutionError(message);
};

const participationSummary = (plays: readonly CompleteGamePlayDraft[]) => {
  const byPlayer = new Map<
    EntityId,
    {
      organizationId: CompleteGamePlayDraft['offenseOrganizationId'];
      plays: number;
      workloadUnits: number;
    }
  >();
  for (const play of plays) {
    for (const p of play.participation) {
      const held = byPlayer.get(p.playerId) ?? {
        organizationId: p.organizationId,
        plays: 0,
        workloadUnits: 0,
      };
      held.plays += 1;
      held.workloadUnits += p.workloadUnits;
      byPlayer.set(p.playerId, held);
    }
  }
  return [...byPlayer.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([playerId, value]) => ({ playerId, ...value }));
};

export const resolveScheduledGameChange = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  fixtureId: string,
): ScheduledGameChange => {
  const initial = createInitialGameSession(world, ruleset, fixtureId);
  const fixture =
    world.football.fixtures.find((f) => f.id === fixtureId) ??
    fail(`${fixtureId} is not a fixture`);
  const rngDrawStart = world.rng.draws;

  // Compatibility path: the session is ephemeral. Keep Package E's record-id order by
  // reserving only the game id before the segment; the ephemeral session id is removed
  // before this pure change is returned.
  const sessionWorld: FootballWorld = {
    ...world,
    nextIds: { ...world.nextIds, record: initial.nextRecord - 1 },
    football: {
      ...world.football,
      gameSessions: [...world.football.gameSessions, initial.session],
    },
  };
  let segment: ReturnType<typeof resolveGameSegmentChange>;
  try {
    segment = resolveGameSegmentChange(
      sessionWorld,
      ruleset,
      initial.session.id,
      { kind: 'until_final', liveInterventions: 'compatibility_ignore' },
    );
  } catch (error) {
    if (error instanceof GameSegmentResolutionError) fail(error.message);
    throw error;
  }
  const finalSession =
    segment.nextWorld.football.gameSessions.find(
      (row) => row.id === initial.session.id,
    ) ?? fail(`game ${fixtureId} segment lost its session`);
  if (finalSession.gameState.status !== 'final')
    fail(`game ${fixtureId} segment did not reach final state`);

  let workingWorld: FootballWorld = {
    ...segment.nextWorld,
    football: {
      ...segment.nextWorld.football,
      gameSessions: segment.nextWorld.football.gameSessions.filter(
        (row) => row.id !== initial.session.id,
      ),
    },
  };
  const gameId = initial.gameId;
  const state = finalSession.gameState;
  const plays: CompleteGamePlayDraft[] = [...segment.plays];
  const eventSpecs: EventSpec[] = [...segment.eventSpecs];
  const medicalEpisodeIds = plays.flatMap((play) => play.medicalEpisodeIds);
  const rngDrawCount = workingWorld.rng.draws - rngDrawStart;

  const playIds = plays.map((p) => p.id);
  const finalGamePlays = workingWorld.football.plays
    .filter((p) => p.gameId === gameId)
    .sort((a, b) => a.sequence - b.sequence);
  const statistics = deriveGameStatistics(finalGamePlays);
  const summary = participationSummary(plays);
  const gameRecord: FootballGameRecord = {
    id: gameId,
    fixtureId: fixture.id,
    playedAt: world.simDate,
    homeOrganizationId: fixture.homeOrganizationId,
    awayOrganizationId: fixture.awayOrganizationId,
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    gamePlanSnapshotIds: initial.session.gamePlanSnapshotIds,
    playIds,
    participationSummary: summary,
    statistics,
    medicalEpisodeIds: [...medicalEpisodeIds],
    rngDrawStart,
    rngDrawCount,
    reconciliation: {
      playCount: plays.length,
      finalPeriod: state.period,
      finalClockSecondsRemaining: state.clockSecondsRemaining,
      hash: hashCanonical({
        domain: 'sport-sim/package-e-game-draft',
        version: 1,
        fixtureId: fixture.id,
        finalState: state,
        traceHashes: plays.map((p) => p.traceHash),
      }),
    },
  };
  const reconciliationFindings = reconcileFinalGame(gameRecord, finalGamePlays);
  if (reconciliationFindings.length > 0)
    fail(
      `final game reconciliation failed: ${reconciliationFindings
        .map((finding) => finding.code)
        .join(', ')}`,
    );

  const nextFootball: FootballState = {
    ...workingWorld.football,
    fixtures: workingWorld.football.fixtures.map((f) =>
      f.id === fixture.id
        ? { ...f, status: 'final' as const, finalGameId: gameId }
        : f,
    ),
    games: [...workingWorld.football.games, gameRecord],
  };
  let nextWorld: FootballWorld = {
    ...workingWorld,
    football: nextFootball,
    rng: workingWorld.rng,
  };

  eventSpecs.push({
    type: 'ScheduledGameResolved',
    payload: {
      fixtureId: fixture.id,
      gameId,
      homeOrganizationId: fixture.homeOrganizationId,
      awayOrganizationId: fixture.awayOrganizationId,
      homeScore: state.homeScore,
      awayScore: state.awayScore,
      playCount: plays.length,
      rngDrawStart,
      rngDrawCount,
    },
  });

  const observationInputs: FootballObservationInput[] = [];
  for (const organizationId of [
    fixture.homeOrganizationId,
    fixture.awayOrganizationId,
  ] as const) {
    const sourcePersonId = defaultFootballObserver(nextWorld, organizationId);
    const observedPlay = finalGamePlays.find((play) =>
      play.participation.some((p) => p.organizationId === organizationId),
    );
    const subject = observedPlay?.participation.find(
      (p) => p.organizationId === organizationId,
    );
    if (
      sourcePersonId === null ||
      observedPlay === undefined ||
      subject === undefined
    )
      continue;
    observationInputs.push({
      sourcePersonId,
      organizationId,
      fixtureId: fixture.id,
      gameId,
      playId: observedPlay.id,
      observationType: 'execution_result',
      subjectPlayerId: subject.playerId,
    });
  }
  if (observationInputs.length > 0) {
    const observations = createFootballObservationClaims(
      nextWorld,
      observationInputs,
    );
    nextWorld = observations.nextWorld;
    eventSpecs.push(...observations.eventSpecs);
  }

  return {
    nextWorld,
    eventSpecs,
    gameDraft: {
      gameRecord,
      plays,
      finalState: state,
      rngDrawStart,
      rngDrawCount,
    },
  };
};
