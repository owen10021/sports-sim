import type { EventSpec } from './commandRouter';
import { mintRecordId } from './commandSupport';
import { developmentProfileFor } from './development';
import {
  applyFootballUsageEvidence,
  type FootballUsageEvidence,
} from './developmentFootballUsage';
import type {
  FootballPlayStateFact,
  FootballState,
  GameDayDesignation,
  GameSession,
  GameState,
  ResolvedPlayFact,
} from './football';
import { resolveFootballInjuryOccurrence } from './footballInjuries';
import {
  deriveEmergencyPersonnelTrigger,
  detectGameIntervention,
  materiallyChangedFromPriorIntervention,
} from './gameInterventions';
import { assessFootballMedicalEpisodeAtGameTime } from './gameTimeMedical';
import { requireFootballRules, type FootballRulesV1 } from './footballRules';
import { footballForGameSession, gameSessionProblems } from './gameSession';
import { type ResolvedPlayDraft, resolvePlay } from './playResolver';
import { medicalWorkloadCap } from './medical';
import { createMedicalEpisodeChange } from './medicalCommands';
import { DeterministicRng } from './rng';
import type { LeagueRulesetManifest } from './ruleset';
import { recordCausalLinksForPlay } from './sundayProof';
import type { RecordId } from './ids';
import type { FootballWorld } from './world';

export type GameSegmentBoundaryPolicy =
  | {
      readonly kind: 'until_final';
      readonly liveInterventions?: 'pause' | 'compatibility_ignore';
    }
  | { readonly kind: 'maxPlays'; readonly maxPlays: number };

export interface GameSegmentPlayDraft extends ResolvedPlayDraft {
  readonly id: RecordId;
  readonly medicalEpisodeIds: readonly RecordId[];
}

export interface GameSegmentChange {
  readonly nextWorld: FootballWorld;
  readonly eventSpecs: readonly EventSpec[];
  readonly plays: readonly GameSegmentPlayDraft[];
}

export class GameSegmentResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameSegmentResolutionError';
  }
}

const fail = (message: string): never => {
  throw new GameSegmentResolutionError(message);
};

const workloadOf = (state: GameState, playerId: string): number =>
  state.workloadByPlayer.find((x) => x.playerId === playerId)?.workloadUnits ??
  0;

const maxPotentialWorkload = (
  rules: FootballRulesV1,
  football: FootballState,
  designation: GameDayDesignation,
): number => {
  if (
    designation.status !== 'active' ||
    designation.unitKey === null ||
    designation.roleKey === null
  )
    return 0;
  const plan = football.gamePlans.find(
    (p) =>
      p.fixtureId === designation.fixtureId &&
      p.organizationId === designation.organizationId,
  );
  if (plan === undefined) return 0;
  const loads = new Map(
    rules.exposureConversion.map((x) => [x.actionKey, x.loadUnitsPerExposure]),
  );
  let max = 0;
  for (const concept of rules.concepts) {
    if (
      concept.side !== designation.unitKey ||
      !plan.conceptKeys.includes(concept.conceptKey)
    )
      continue;
    for (const formationKey of concept.formationKeys) {
      const formation = rules.formations.find(
        (f) =>
          f.formationKey === formationKey && f.side === designation.unitKey,
      );
      if (formation === undefined) continue;
      for (const slot of formation.slots) {
        if (!slot.eligibleRoles.includes(designation.roleKey)) continue;
        const units = concept.assignments
          .filter((a) => a.slotKeys.includes(slot.slotKey))
          .reduce((sum, a) => sum + (loads.get(a.actionKey) ?? 0), 0);
        max = Math.max(max, units);
      }
    }
  }
  return max;
};

const footballForAvailablePlayers = (
  world: FootballWorld,
  session: GameSession,
  rules: FootballRulesV1,
): FootballState => {
  const overlaid = footballForGameSession(world, session);
  return {
    ...overlaid,
    designations: overlaid.designations.filter((d) => {
      if (d.status !== 'active' || d.fixtureId !== session.fixtureId)
        return true;
      const cap = medicalWorkloadCap(world, d.organizationId, d.playerId);
      if (cap === null) return true;
      const current = workloadOf(session.gameState, d.playerId);
      const nextMaximum = maxPotentialWorkload(rules, overlaid, d);
      return current < cap && current + nextMaximum <= cap;
    }),
  };
};

const assertMedicalCaps = (
  world: FootballWorld,
  state: GameState,
  play: ResolvedPlayDraft,
): void => {
  for (const p of play.participation) {
    const cap = medicalWorkloadCap(world, p.organizationId, p.playerId);
    if (cap === null) continue;
    const total = workloadOf(state, p.playerId);
    if (total > cap)
      fail(
        `player ${p.playerId} exceeded medical workload cap ${cap} with ${total} units`,
      );
  }
};

const usageEvidenceFor = (
  playId: RecordId,
  occurredAt: string,
  play: ResolvedPlayDraft,
): readonly FootballUsageEvidence[] =>
  play.participation.map((p) => ({
    fixtureId: play.fixtureId,
    playId,
    organizationId: p.organizationId,
    playerId: p.playerId,
    occurredAt,
    workloadUnits: p.workloadUnits,
    contactClass: p.contactClass,
    responsibilityExposures: p.responsibilityExposures,
    actionExposures: p.actionExposures,
  }));

const createdEpisodeId = (
  before: FootballWorld,
  after: FootballWorld,
): RecordId => {
  const prior = new Set(before.medical.episodes.map((e) => e.id));
  const created = after.medical.episodes.filter((e) => !prior.has(e.id));
  if (created.length !== 1)
    return fail(
      `football medical ingress created ${created.length} episodes, expected 1`,
    );
  return created[0]!.id;
};

const stateFact = (state: GameState): FootballPlayStateFact => ({
  possessionOrganizationId: state.possessionOrganizationId,
  period: state.period,
  clockSecondsRemaining: state.clockSecondsRemaining,
  down: state.down,
  yardsToGo: state.yardsToGo,
  yardLine: state.yardLine,
  homeScore: state.homeScore,
  awayScore: state.awayScore,
  nextSnap: state.nextSnap,
  status: state.status,
});

const persistedPlayFact = (input: {
  readonly id: RecordId;
  readonly session: GameSession;
  readonly preState: GameState;
  readonly postState: GameState;
  readonly draft: ResolvedPlayDraft;
  readonly medicalEpisodeIds: readonly RecordId[];
}): ResolvedPlayFact => ({
  id: input.id,
  gameId: input.session.gameId,
  fixtureId: input.draft.fixtureId,
  sequence: input.draft.sequence,
  homeOrganizationId: input.session.homeOrganizationId,
  awayOrganizationId: input.session.awayOrganizationId,
  offenseOrganizationId: input.draft.offenseOrganizationId,
  defenseOrganizationId: input.draft.defenseOrganizationId,
  pre: stateFact(input.preState),
  post: stateFact(input.postState),
  offense: input.draft.offense,
  defense: input.draft.defense,
  playCategory: input.draft.playCategory,
  resultKind: input.draft.resultKind,
  yardsGained: input.draft.yardsGained,
  turnover: input.draft.turnover,
  touchdown: input.draft.touchdown,
  safety: input.draft.safety,
  kick: input.draft.kick,
  penalty: input.draft.penalty,
  penaltyAccepted: input.draft.penaltyAccepted,
  playStands: input.draft.playStands,
  clockSecondsUsed: input.draft.clockSecondsUsed,
  principals: input.draft.principals,
  participation: input.draft.participation,
  medicalEpisodeIds: input.medicalEpisodeIds,
  rngDrawStart: input.draft.rngDrawStart,
  rngDrawCount: input.draft.rngDrawCount,
  traceHash: input.draft.traceHash,
});

const boundedPlayCount = (policy: GameSegmentBoundaryPolicy): number => {
  if (policy.kind === 'until_final') return Number.MAX_SAFE_INTEGER;
  if (!Number.isSafeInteger(policy.maxPlays) || policy.maxPlays < 1)
    return fail('maxPlays must be a positive safe integer');
  return policy.maxPlays;
};

export const resolveGameSegmentChange = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  sessionId: string,
  boundaryPolicy: GameSegmentBoundaryPolicy,
): GameSegmentChange => {
  const original = world.football.gameSessions.find(
    (row) => row.id === sessionId,
  );
  if (original === undefined) return fail(`${sessionId} is not a game session`);
  const problems = gameSessionProblems(world, ruleset, original);
  if (problems.length > 0) return fail(problems.join('; '));
  if (original.status !== 'in_progress')
    return fail(`session ${sessionId} is not in progress`);
  if (world.rng.draws !== original.rngDraws)
    return fail(
      `session ${sessionId} RNG continuation ${original.rngDraws} does not match world ${world.rng.draws}`,
    );

  const rules = requireFootballRules(ruleset);
  const rng = DeterministicRng.fromState(world.rng);
  let workingWorld = world;
  let session = original;
  const plays: GameSegmentPlayDraft[] = [];
  const eventSpecs: EventSpec[] = [];
  const maxPlays = boundedPlayCount(boundaryPolicy);
  const MAX_GAME_PLAYS = 2000;

  while (session.gameState.status !== 'final' && plays.length < maxPlays) {
    if (session.gameState.playsResolved >= MAX_GAME_PLAYS)
      return fail(
        `game ${session.fixtureId} exceeded ${MAX_GAME_PLAYS} plays without reaching final`,
      );
    const preState = session.gameState;
    const prePlayWorld = workingWorld;
    // Keep the committed designation baseline separate from the directive-projected
    // next-snap view. A remove_player directive intentionally disappears from the
    // projected view, but that loss is exactly what the emergency boundary must see.
    const committedFootball = footballForGameSession(workingWorld, {
      ...session,
      directiveIds: [],
    });
    const football = footballForAvailablePlayers(workingWorld, session, rules);
    const sourcePlay = [...workingWorld.football.plays]
      .filter((row) => row.gameId === session.gameId)
      .sort((a, b) => b.sequence - a.sequence)[0];
    const emergencyTrigger =
      sourcePlay === undefined
        ? null
        : deriveEmergencyPersonnelTrigger(
            committedFootball,
            football,
            ruleset,
            session,
            sourcePlay.id,
          );
    if (emergencyTrigger !== null) {
      const draft = detectGameIntervention(
        workingWorld,
        ruleset,
        session,
        emergencyTrigger,
      );
      if (draft !== null) {
        const interventionMint = mintRecordId(workingWorld);
        const intervention = {
          ...draft,
          id: interventionMint.id,
          status: 'pending' as const,
          resolutionReceiptId: null,
          resolvedActionKey: null,
          directive: null,
          resolvedAt: null,
        };
        session = {
          ...session,
          status: 'awaiting_intervention',
          pendingInterventionId: intervention.id,
        };
        workingWorld = {
          ...workingWorld,
          nextIds: { ...workingWorld.nextIds, record: interventionMint.next },
          football: {
            ...workingWorld.football,
            gameInterventions: [
              ...workingWorld.football.gameInterventions,
              intervention,
            ],
          },
        };
        break;
      }
    }
    let resolved;
    try {
      resolved = resolvePlay(
        {
          ruleset,
          football,
          latent: {
            roster: workingWorld.roster,
            development: workingWorld.development,
            medical: workingWorld.medical,
          },
          gameState: session.gameState,
        },
        rng,
      );
    } catch (error) {
      if (error instanceof Error) return fail(error.message);
      throw error;
    }
    const nextState = resolved.nextGameState;
    assertMedicalCaps(workingWorld, nextState, resolved.resolved);

    const playMint = mintRecordId(workingWorld);
    const playId = playMint.id;
    const provisional = persistedPlayFact({
      id: playId,
      session,
      preState,
      postState: nextState,
      draft: resolved.resolved,
      medicalEpisodeIds: [],
    });
    workingWorld = {
      ...workingWorld,
      rng: rng.snapshot(),
      nextIds: { ...workingWorld.nextIds, record: playMint.next },
      football: {
        ...workingWorld.football,
        plays: [...workingWorld.football.plays, provisional],
      },
    };

    const usage = applyFootballUsageEvidence(
      workingWorld,
      ruleset,
      usageEvidenceFor(playId, world.simDate, resolved.resolved),
    );
    workingWorld = usage.nextWorld;
    eventSpecs.push(...usage.eventSpecs);

    const playMedicalIds: RecordId[] = [];
    const participants = [...resolved.resolved.participation].sort((a, b) =>
      a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0,
    );
    for (const participant of participants) {
      const readiness = workingWorld.development.readiness.find(
        (r) => r.playerId === participant.playerId,
      );
      if (readiness === undefined)
        return fail(`missing D readiness for ${participant.playerId}`);
      const profile = developmentProfileFor(
        workingWorld.development,
        participant.playerId,
      );
      if (profile === undefined)
        return fail(
          `missing D development profile for ${participant.playerId}`,
        );
      const occurrence = resolveFootballInjuryOccurrence(
        rules,
        {
          fixtureId: session.fixtureId,
          playId,
          organizationId: participant.organizationId,
          playerId: participant.playerId,
          occurredAt: world.simDate,
          playCategory: resolved.resolved.playCategory,
          contactClass: participant.contactClass,
          actionExposures: participant.actionExposures,
          fatigueBp: readiness.acuteFatigueBp,
          durabilityBp: profile.durabilityBp,
        },
        rng.nextU32(),
      );
      if (occurrence === null) continue;
      const beforeMedical = { ...workingWorld, rng: rng.snapshot() };
      const medical = createMedicalEpisodeChange(
        beforeMedical,
        occurrence.medicalInput,
      );
      const episodeId = createdEpisodeId(beforeMedical, medical.nextWorld);
      workingWorld = medical.nextWorld;
      eventSpecs.push(...medical.eventSpecs);
      playMedicalIds.push(episodeId);
    }
    workingWorld = { ...workingWorld, rng: rng.snapshot() };
    if (playMedicalIds.length > 0) {
      workingWorld = {
        ...workingWorld,
        football: {
          ...workingWorld.football,
          plays: workingWorld.football.plays.map((p) =>
            p.id === playId ? { ...p, medicalEpisodeIds: playMedicalIds } : p,
          ),
        },
      };
    }
    const persistedPlay = workingWorld.football.plays.find(
      (p) => p.id === playId,
    );
    if (persistedPlay === undefined)
      return fail(
        `persisted play ${playId} disappeared before causal recording`,
      );
    const causal = recordCausalLinksForPlay(
      prePlayWorld,
      workingWorld,
      persistedPlay,
    );
    workingWorld = causal.nextWorld;
    eventSpecs.push(...causal.eventSpecs);
    plays.push({
      ...resolved.resolved,
      id: playId,
      medicalEpisodeIds: playMedicalIds,
    });
    session = {
      ...session,
      gameState: nextState,
      rngDraws: rng.snapshot().draws,
      updatedAt: world.simDate,
    };

    // A committed football-created injury is a legal post-play boundary. Assess it
    // without consuming RNG, then stop before another football draw only when the
    // organization actually has a material decision to make. The legacy complete-game
    // compatibility path deliberately preserves Package E/F football truth by not
    // introducing the newer live-session pause into its ephemeral session.
    const detectLiveInterventions =
      boundaryPolicy.kind !== 'until_final' ||
      boundaryPolicy.liveInterventions !== 'compatibility_ignore';
    for (const episodeId of detectLiveInterventions ? playMedicalIds : []) {
      const episode = workingWorld.medical.episodes.find(
        (row) => row.id === episodeId,
      );
      const participant = resolved.resolved.participation.find(
        (row) => row.playerId === episode?.playerId,
      );
      if (episode === undefined || participant === undefined) continue;
      const assessment = assessFootballMedicalEpisodeAtGameTime(
        workingWorld,
        ruleset,
        {
          sessionId: session.id,
          fixtureId: session.fixtureId,
          playId,
          playerId: participant.playerId,
          organizationId: participant.organizationId,
          episodeId,
        },
      );
      const draft = detectGameIntervention(workingWorld, ruleset, session, {
        kind: 'medical_workload',
        organizationId: participant.organizationId,
        playerId: participant.playerId,
        sourcePlayId: playId,
        sourceEpisodeId: episodeId,
        assessment: assessment.organizationFacts.assessment,
        effectiveMaxLoadUnits:
          assessment.organizationFacts.effectiveMaxLoadUnits,
      });
      if (draft === null) continue;
      const prior = workingWorld.football.gameInterventions
        .filter(
          (row) =>
            row.sessionId === session.id && row.category === draft.category,
        )
        .sort((a, b) =>
          a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
        )[0];
      if (
        prior !== undefined &&
        !materiallyChangedFromPriorIntervention(prior, draft)
      )
        continue;
      const interventionMint = mintRecordId(workingWorld);
      const intervention = {
        ...draft,
        id: interventionMint.id,
        status: 'pending' as const,
        resolutionReceiptId: null,
        resolvedActionKey: null,
        directive: null,
        resolvedAt: null,
      };
      session = {
        ...session,
        status: 'awaiting_intervention',
        pendingInterventionId: intervention.id,
      };
      workingWorld = {
        ...workingWorld,
        nextIds: { ...workingWorld.nextIds, record: interventionMint.next },
        football: {
          ...workingWorld.football,
          gameInterventions: [
            ...workingWorld.football.gameInterventions,
            intervention,
          ],
        },
      };
      break;
    }
    if (session.status === 'awaiting_intervention') break;
  }

  session = {
    ...session,
    status:
      session.status === 'awaiting_intervention'
        ? 'awaiting_intervention'
        : session.gameState.status === 'final'
          ? 'finalizing'
          : 'in_progress',
    segmentCount: session.segmentCount + 1,
    rngDraws: rng.snapshot().draws,
    updatedAt: world.simDate,
  };
  workingWorld = {
    ...workingWorld,
    rng: rng.snapshot(),
    football: {
      ...workingWorld.football,
      gameSessions: workingWorld.football.gameSessions.map((row) =>
        row.id === session.id ? session : row,
      ),
    },
  };
  return { nextWorld: workingWorld, eventSpecs, plays };
};
