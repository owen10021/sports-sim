import { effectiveRightsAt, type DecisionRight } from './authority';
import {
  gameCastFrames,
  gameCastFramesForSession,
  type GameCastFrame,
} from './gameCast';
import { legalGameInterventionActions } from './gameInterventions';
import {
  deriveGameInterventionResolutionPolicy,
  type GameInterventionPolicyResult,
} from './gameSessionPolicy';
import type { EntityId, RecordId } from './ids';
import type { LeagueRulesetManifest } from './ruleset';
import {
  packageFReadMeta,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';
import type { FootballWorld } from './world';

export type PackageGLiveGameStatus = 'pregame' | 'live' | 'decision' | 'final';

export interface PackageGLiveGameDecision {
  readonly interventionId: RecordId;
  readonly category: string;
  readonly organizationId: EntityId;
  readonly sourcePlayId: RecordId | null;
  readonly sourceRecordIds: readonly RecordId[];
  readonly situationFacts: unknown;
  readonly requiredRights: readonly string[];
  readonly viewerRights: readonly DecisionRight[];
  readonly legalActions: readonly string[];
  readonly policyKind: GameInterventionPolicyResult['kind'];
  readonly policyAction: string | null;
  readonly policyRecordIds: readonly string[];
  readonly decisionOwnerPersonIds: readonly EntityId[];
  readonly canExecute: boolean;
  readonly disabledReason:
    | 'different_organization'
    | 'missing_right'
    | 'no_legal_action'
    | 'delegated_resolution'
    | 'automatic_fallback'
    | 'blocked_no_policy'
    | null;
}

export interface PackageGLiveGameView {
  readonly meta: PackageFReadMeta;
  readonly fixtureId: RecordId;
  readonly status: PackageGLiveGameStatus;
  readonly sessionId: RecordId | null;
  readonly gameId: RecordId | null;
  readonly frames: readonly GameCastFrame[];
  readonly situation: {
    readonly period: number;
    readonly clockSecondsRemaining: number;
    readonly down: number;
    readonly yardsToGo: number;
    readonly yardLine: number;
    readonly homeScore: number;
    readonly awayScore: number;
  } | null;
  readonly decision: PackageGLiveGameDecision | null;
}

const safeSituationFacts = (
  category: string,
  facts: unknown,
): Readonly<Record<string, unknown>> => {
  if (typeof facts !== 'object' || facts === null || Array.isArray(facts))
    return {};
  const row = facts as Readonly<Record<string, unknown>>;
  if (category === 'organizational_directive')
    return typeof row.contingencyKey === 'string'
      ? { contingencyKey: row.contingencyKey }
      : {};
  if (category === 'medical_workload')
    return {
      ...(typeof row.playerId === 'string' ? { playerId: row.playerId } : {}),
      ...(typeof row.assessment === 'string'
        ? { assessment: row.assessment }
        : {}),
      ...(typeof row.effectiveMaxLoadUnits === 'number'
        ? { effectiveMaxLoadUnits: row.effectiveMaxLoadUnits }
        : {}),
    };
  if (category === 'emergency_personnel')
    return {
      ...(typeof row.playerId === 'string' ? { playerId: row.playerId } : {}),
      ...(typeof row.unitKey === 'string' ? { unitKey: row.unitKey } : {}),
      ...(typeof row.roleKey === 'string' ? { roleKey: row.roleKey } : {}),
      ...(Array.isArray(row.eligibleReplacementPlayerIds)
        ? {
            eligibleReplacementPlayerIds:
              row.eligibleReplacementPlayerIds.filter(
                (value): value is string => typeof value === 'string',
              ),
          }
        : {}),
    };
  return {};
};
const categoryFor = (category: string) =>
  category === 'medical_workload'
    ? 'workload_usage'
    : category === 'emergency_personnel'
      ? 'game_day_activation'
      : category === 'organizational_directive'
        ? 'scheme'
        : null;

export const buildPackageGLiveGameView = (
  world: FootballWorld,
  viewer: PackageFViewer,
  fixtureId: RecordId,
  ruleset: LeagueRulesetManifest,
): PackageGLiveGameView => {
  const meta = packageFReadMeta(world, viewer);
  const fixture = world.football.fixtures.find((row) => row.id === fixtureId);
  if (fixture === undefined)
    throw new Error(`fixture ${fixtureId} does not exist`);
  if (
    fixture.homeOrganizationId !== viewer.organizationId &&
    fixture.awayOrganizationId !== viewer.organizationId
  )
    throw new Error('viewer organization does not participate in this fixture');

  if (fixture.status === 'final' && fixture.finalGameId !== null) {
    const frames = gameCastFrames(
      world,
      fixture.finalGameId,
      viewer.organizationId,
    );
    const last = frames.at(-1);
    return {
      meta,
      fixtureId,
      status: 'final',
      sessionId: null,
      gameId: fixture.finalGameId,
      frames,
      situation:
        last === undefined
          ? null
          : {
              period: last.period,
              clockSecondsRemaining: last.clockSecondsRemaining,
              down: last.down,
              yardsToGo: last.yardsToGo,
              yardLine: last.yardLine,
              homeScore: last.homeScore,
              awayScore: last.awayScore,
            },
      decision: null,
    };
  }

  const session = world.football.gameSessions.find(
    (row) => row.fixtureId === fixtureId,
  );
  if (session === undefined)
    return {
      meta,
      fixtureId,
      status: 'pregame',
      sessionId: null,
      gameId: null,
      frames: [],
      situation: null,
      decision: null,
    };

  const frames = gameCastFramesForSession(world, session.id);
  const gs = session.gameState;
  let decision: PackageGLiveGameDecision | null = null;
  if (
    session.status === 'awaiting_intervention' &&
    session.pendingInterventionId !== null
  ) {
    const intervention = world.football.gameInterventions.find(
      (row) => row.id === session.pendingInterventionId,
    );
    if (intervention === undefined)
      throw new Error('pending game intervention does not exist');
    const category = categoryFor(intervention.category);
    const viewerRights =
      category === null || intervention.organizationId !== viewer.organizationId
        ? []
        : effectiveRightsAt(
            world,
            intervention.organizationId,
            viewer.actorPersonId,
            category,
            world.simDate,
          ).rights;
    const legalActions =
      intervention.organizationId === viewer.organizationId
        ? legalGameInterventionActions(
            world,
            ruleset,
            intervention,
            viewer.actorPersonId,
          )
        : [];
    const hasRequired = intervention.requiredRights.every((right) =>
      viewerRights.includes(right as DecisionRight),
    );
    const policy = deriveGameInterventionResolutionPolicy(
      world,
      ruleset,
      intervention,
      intervention.organizationId,
    );
    const decisionOwnerPersonIds =
      policy.kind === 'human_action_required' ||
      policy.kind === 'blocked_no_policy'
        ? policy.actorPersonIds
        : [policy.actorPersonId];
    const policyAction =
      policy.kind === 'delegated_action' ||
      policy.kind === 'deterministic_fallback'
        ? policy.action
        : null;
    const canExecute =
      policy.kind === 'human_action_required' &&
      hasRequired &&
      legalActions.length > 0;
    decision = {
      interventionId: intervention.id,
      category: intervention.category,
      organizationId: intervention.organizationId,
      sourcePlayId: intervention.sourcePlayId,
      sourceRecordIds: [...intervention.sourceRecordIds],
      situationFacts: safeSituationFacts(
        intervention.category,
        intervention.situationFacts,
      ),
      requiredRights: [...intervention.requiredRights],
      viewerRights: [...viewerRights],
      legalActions: [...legalActions],
      policyKind: policy.kind,
      policyAction,
      policyRecordIds: [...policy.policyRecordIds],
      decisionOwnerPersonIds,
      canExecute,
      disabledReason:
        intervention.organizationId !== viewer.organizationId
          ? 'different_organization'
          : policy.kind === 'delegated_action'
            ? 'delegated_resolution'
            : policy.kind === 'deterministic_fallback'
              ? 'automatic_fallback'
              : policy.kind === 'blocked_no_policy'
                ? 'blocked_no_policy'
                : !hasRequired
                  ? 'missing_right'
                  : legalActions.length === 0
                    ? 'no_legal_action'
                    : null,
    };
  }

  return {
    meta,
    fixtureId,
    status: decision === null ? 'live' : 'decision',
    sessionId: session.id,
    gameId: session.gameId,
    frames,
    situation: {
      period: gs.period,
      clockSecondsRemaining: gs.clockSecondsRemaining,
      down: gs.down,
      yardsToGo: gs.yardsToGo,
      yardLine: gs.yardLine,
      homeScore: gs.homeScore,
      awayScore: gs.awayScore,
    },
    decision,
  };
};
