import { latestMedicalClearance, type MedicalParticipation } from './medical';
import type { EntityId, RecordId } from './ids';
import type { LeagueRulesetManifest } from './ruleset';
import type { FootballWorld } from './world';

export interface GameTimeMedicalAssessmentInput {
  readonly sessionId: RecordId;
  readonly fixtureId: RecordId;
  readonly playId: RecordId;
  readonly playerId: EntityId;
  readonly organizationId: EntityId;
  readonly episodeId: RecordId;
}

export interface GameTimeMedicalOrganizationFacts {
  readonly episodeId: string;
  readonly playerId: string;
  readonly conditionKey: string;
  readonly assessment: 'remove_from_game' | 'restrict_workload' | 'monitor';
  readonly recommendation: {
    readonly participation: MedicalParticipation;
    readonly maxLoadUnits: number | null;
  };
  readonly effectiveParticipation: MedicalParticipation;
  readonly effectiveMaxLoadUnits: number | null;
}

export interface GameTimeMedicalAssessmentChange {
  readonly nextWorld: FootballWorld;
  readonly organizationFacts: GameTimeMedicalOrganizationFacts;
}

const fail = (message: string): never => {
  throw new Error(`game-time medical assessment: ${message}`);
};

const participationRank = (value: MedicalParticipation): number =>
  value === 'out' ? 0 : value === 'limited' ? 1 : 2;

/**
 * Same-day Package-D medical seam for an injury created by football during an active
 * game session. It deliberately consumes no RNG: the sideline receives a categorical
 * assessment derived from the already-committed episode, never the latent basis-point
 * values themselves. Existing legal clearance remains a hard upper bound.
 */
export const assessFootballMedicalEpisodeAtGameTime = (
  world: FootballWorld,
  _ruleset: LeagueRulesetManifest,
  input: GameTimeMedicalAssessmentInput,
): GameTimeMedicalAssessmentChange => {
  const session = world.football.gameSessions.find(
    (row) => row.id === input.sessionId,
  );
  if (session === undefined || session.status !== 'in_progress')
    return fail('requires an active session');
  if (session.fixtureId !== input.fixtureId)
    return fail('fixture does not match the active session');
  if (
    input.organizationId !== session.homeOrganizationId &&
    input.organizationId !== session.awayOrganizationId
  )
    return fail('organization does not belong to the active session');

  const play = world.football.plays.find((row) => row.id === input.playId);
  if (
    play === undefined ||
    play.fixtureId !== input.fixtureId ||
    play.gameId !== session.gameId
  )
    return fail('play does not belong to the active session fixture');
  if (!play.medicalEpisodeIds.includes(input.episodeId))
    return fail('play does not reference the medical episode');
  if (
    !play.participation.some(
      (row) =>
        row.playerId === input.playerId &&
        row.organizationId === input.organizationId,
    )
  )
    return fail('player/organization does not match play participation');

  const episode = world.medical.episodes.find(
    (row) => row.id === input.episodeId,
  );
  if (episode === undefined) return fail('episode does not exist');
  if (episode.sourceKind !== 'football')
    return fail('episode is not football-created');
  if (episode.status !== 'open') return fail('episode is closed');
  if (episode.playerId !== input.playerId)
    return fail('episode player does not match');
  if (episode.onsetAt !== world.simDate)
    return fail('episode is not a same-day injury');

  const recommendation: GameTimeMedicalOrganizationFacts['recommendation'] =
    episode.initialStructuralSeverityBp >= 7000 ||
    episode.baselineReinjuryRiskBp >= 7500
      ? { participation: 'out', maxLoadUnits: 0 }
      : episode.initialStructuralSeverityBp >= 3500 ||
          episode.baselineReinjuryRiskBp >= 4000
        ? { participation: 'limited', maxLoadUnits: 20 }
        : { participation: 'full', maxLoadUnits: null };
  const clearance = latestMedicalClearance(
    world.medical,
    episode.id,
    input.organizationId as never,
  );
  const effectiveParticipation =
    clearance !== undefined &&
    participationRank(clearance.participation) <
      participationRank(recommendation.participation)
      ? clearance.participation
      : recommendation.participation;
  const recommendationCap =
    recommendation.participation === 'out' ? 0 : recommendation.maxLoadUnits;
  const clearanceCap =
    clearance?.participation === 'out' ? 0 : (clearance?.maxLoadUnits ?? null);
  const effectiveMaxLoadUnits =
    recommendationCap === null
      ? clearanceCap
      : clearanceCap === null
        ? recommendationCap
        : Math.min(recommendationCap, clearanceCap);

  return {
    nextWorld: world,
    organizationFacts: {
      episodeId: episode.id,
      playerId: episode.playerId,
      conditionKey: episode.conditionKey,
      assessment:
        effectiveParticipation === 'out'
          ? 'remove_from_game'
          : effectiveParticipation === 'limited'
            ? 'restrict_workload'
            : 'monitor',
      recommendation,
      effectiveParticipation,
      effectiveMaxLoadUnits,
    },
  };
};
