import type { CommandPayloadBase } from './audit';
import {
  effectiveRightsAt,
  isProtectedAt,
  type DecisionCategory,
} from './authority';
import type { RouteContext, RouteOutcome } from './commandRouter';
import { bad, mintRecordIds, type Cmd } from './commandSupport';
import { createInitialGameSession, GameSessionError } from './gameSession';
import {
  resolveGameSegmentChange,
  GameSegmentResolutionError,
} from './gameSegmentResolver';
import {
  contingencyGameSessionDirective,
  legalGameInterventionActions,
  medicalGameSessionDirective,
  personnelGameSessionDirective,
} from './gameInterventions';
import { isValidId } from './ids';

export const GAME_SESSION_COMMAND_TYPES = [
  'StartGameSession',
  'AdvanceGameSession',
  'ResolveGameIntervention',
] as const;
export type GameSessionCommandType =
  (typeof GAME_SESSION_COMMAND_TYPES)[number];

const PROGRESSION_AUTHORITY: ReadonlySet<string> = new Set([
  'human_gm',
  'commissioner',
  'system',
  'test_harness',
]);

const authorized = (ctx: RouteContext, verb: string): RouteOutcome | null =>
  PROGRESSION_AUTHORITY.has(ctx.actor.kind)
    ? null
    : {
        ok: false,
        stage: 'authorization',
        code: 'UNAUTHORIZED_ACTOR',
        message: `${ctx.actor.kind} cannot ${verb}`,
      };

const routeStart = (ctx: RouteContext, c: Cmd): RouteOutcome => {
  const denied = authorized(ctx, 'start game sessions');
  if (denied) return denied;
  if (
    Object.keys(c).sort().join(',') !== 'fixtureId,type' ||
    !isValidId(c.fixtureId)
  )
    return bad('StartGameSession needs exactly { fixtureId }');
  try {
    const initial = createInitialGameSession(
      ctx.world,
      ctx.ruleset,
      c.fixtureId,
    );
    return {
      ok: true,
      authorizationDetail: `${ctx.actor.kind} may start game sessions`,
      resolution: {
        nextWorld: {
          ...ctx.world,
          nextIds: { ...ctx.world.nextIds, record: initial.nextRecord },
          football: {
            ...ctx.world.football,
            gameSessions: [...ctx.world.football.gameSessions, initial.session],
          },
        },
        eventSpecs: [
          {
            type: 'GameSessionStarted',
            payload: {
              sessionId: initial.session.id,
              fixtureId: initial.session.fixtureId,
              gameId: initial.gameId,
            },
          },
        ],
        detail: `started game session ${initial.session.id}`,
      },
    };
  } catch (error) {
    if (error instanceof GameSessionError) return bad(error.message);
    throw error;
  }
};

const routeAdvance = (ctx: RouteContext, c: Cmd): RouteOutcome => {
  const denied = authorized(ctx, 'advance game sessions');
  if (denied) return denied;
  if (
    Object.keys(c).sort().join(',') !== 'sessionId,type' ||
    !isValidId(c.sessionId)
  )
    return bad('AdvanceGameSession needs exactly { sessionId }');
  const session = ctx.world.football.gameSessions.find(
    (row) => row.id === c.sessionId,
  );
  if (session === undefined)
    return bad('sessionId does not name a game session');
  if (session.status === 'awaiting_intervention')
    return bad(
      'pending intervention must be resolved before the game advances',
    );
  if (session.status !== 'in_progress')
    return bad('game session is not in progress');
  try {
    const change = resolveGameSegmentChange(
      ctx.world,
      ctx.ruleset,
      c.sessionId,
      { kind: 'maxPlays', maxPlays: 1 },
    );
    return {
      ok: true,
      authorizationDetail: `${ctx.actor.kind} may advance game sessions`,
      resolution: {
        nextWorld: change.nextWorld,
        eventSpecs: change.eventSpecs,
        detail: `advanced game session ${c.sessionId}`,
      },
    };
  } catch (error) {
    if (error instanceof GameSegmentResolutionError) return bad(error.message);
    throw error;
  }
};

const categoryForIntervention = (category: string): DecisionCategory | null => {
  switch (category) {
    case 'medical_workload':
      return 'workload_usage';
    case 'emergency_personnel':
      return 'game_day_activation';
    case 'organizational_directive':
      return 'scheme';
    default:
      return null;
  }
};

const routeResolve = (ctx: RouteContext, c: Cmd): RouteOutcome => {
  if (
    Object.keys(c).sort().join(',') !==
      'actingPersonId,action,expectedInterventionRevision,interventionId,type' ||
    !isValidId(c.interventionId) ||
    !isValidId(c.actingPersonId) ||
    typeof c.action !== 'string' ||
    !Number.isSafeInteger(c.expectedInterventionRevision) ||
    (c.expectedInterventionRevision as number) < 0
  )
    return bad(
      'ResolveGameIntervention needs exactly { interventionId, expectedInterventionRevision, actingPersonId, action }',
    );

  const intervention = ctx.world.football.gameInterventions.find(
    (row) => row.id === c.interventionId,
  );
  if (intervention === undefined)
    return bad('interventionId does not name a game intervention');
  if (intervention.status !== 'pending')
    return bad('game intervention is already resolved');
  // A pending intervention is immutable revision zero; its only mutation is the
  // terminal resolution transition. This keeps stale/re-resolve semantics explicit
  // without introducing a second mutable revision counter into the record model.
  if (c.expectedInterventionRevision !== 0)
    return bad('stale game intervention revision');

  const session = ctx.world.football.gameSessions.find(
    (row) => row.id === intervention.sessionId,
  );
  if (
    session === undefined ||
    session.status !== 'awaiting_intervention' ||
    session.pendingInterventionId !== intervention.id
  )
    return bad('game intervention is not the current pending session decision');
  const currentLegalActions = legalGameInterventionActions(
    ctx.world,
    ctx.ruleset,
    intervention,
    c.actingPersonId as never,
  );
  if (!currentLegalActions.includes(c.action as string))
    return bad('action is not legal for this game intervention');

  const category = categoryForIntervention(intervention.category);
  if (category === null) return bad('unsupported game intervention category');
  const rights = effectiveRightsAt(
    ctx.world,
    intervention.organizationId,
    c.actingPersonId as never,
    category,
    ctx.world.simDate,
  ).rights;
  if (
    intervention.requiredRights.some(
      (right) => !rights.includes(right as never),
    )
  )
    return {
      ok: false,
      stage: 'authorization',
      code: 'UNAUTHORIZED_ACTOR',
      message: 'acting person no longer holds the required live-game authority',
    };

  const protectedConstraints = isProtectedAt(
    ctx.world,
    intervention.organizationId,
    { kind: 'game_intervention', id: intervention.id },
    { action: c.action as string },
    ctx.world.simDate,
  );
  if (protectedConstraints.length > 0)
    return bad(
      'the selected live-game action is blocked by a protected constraint',
    );

  const isMedical = intervention.category === 'medical_workload';
  const needsDirective =
    isMedical ||
    (intervention.category === 'emergency_personnel' &&
      c.action === 'use_next_eligible') ||
    (intervention.category === 'organizational_directive' &&
      c.action === 'apply_existing_contingency');
  if (
    !needsDirective &&
    c.action !== 'keep_current_emphasis' &&
    c.action !== 'shift_existing_contingency'
  )
    return bad(
      'prospective semantics for this intervention action are not installed',
    );

  const minted = mintRecordIds(ctx.world, needsDirective ? 2 : 1);
  const receiptId = minted.ids[0]!;
  const directive = isMedical
    ? medicalGameSessionDirective(
        ctx.world,
        ctx.ruleset,
        intervention,
        c.actingPersonId as never,
        c.action as string,
        minted.ids[1]!,
      )
    : intervention.category === 'emergency_personnel' &&
        c.action === 'use_next_eligible'
      ? personnelGameSessionDirective(
          ctx.world,
          intervention,
          c.action as string,
          minted.ids[1]!,
        )
      : intervention.category === 'organizational_directive' &&
          c.action === 'apply_existing_contingency'
        ? contingencyGameSessionDirective(
            ctx.world,
            intervention,
            c.action as string,
            minted.ids[1]!,
          )
        : null;
  if (needsDirective && directive === null)
    return bad('intervention no longer has a legal prospective directive');
  const resolved = {
    ...intervention,
    status: 'resolved' as const,
    resolutionReceiptId: receiptId,
    resolvedActionKey: c.action as string,
    directive,
    resolvedAt: ctx.world.simDate,
  };
  const nextWorld = {
    ...ctx.world,
    nextIds: { ...ctx.world.nextIds, record: minted.next },
    football: {
      ...ctx.world.football,
      gameInterventions: ctx.world.football.gameInterventions.map((row) =>
        row.id === intervention.id ? resolved : row,
      ),
      gameSessions: ctx.world.football.gameSessions.map((row) =>
        row.id === session.id
          ? {
              ...row,
              status: 'in_progress' as const,
              pendingInterventionId: null,
              directiveIds:
                directive === null
                  ? row.directiveIds
                  : [...row.directiveIds, directive.id],
              updatedAt: ctx.world.simDate,
            }
          : row,
      ),
    },
  };
  return {
    ok: true,
    authorizationDetail: `${String(c.actingPersonId)} currently holds ${intervention.requiredRights.join(',')}`,
    resolution: {
      nextWorld,
      eventSpecs: [
        {
          type: 'GameInterventionResolved',
          payload: {
            interventionId: intervention.id,
            receiptId,
            actingPersonId: c.actingPersonId as string,
            organizationId: intervention.organizationId,
            category,
            action: c.action as string,
            requiredRights: [...intervention.requiredRights],
          },
        },
      ],
      detail: `resolved game intervention ${intervention.id}`,
    },
  };
};

export const routeGameSessionCommand = (
  ctx: RouteContext,
  command: CommandPayloadBase & { readonly type: GameSessionCommandType },
): RouteOutcome => {
  switch (command.type) {
    case 'StartGameSession':
      return routeStart(ctx, command as Cmd);
    case 'AdvanceGameSession':
      return routeAdvance(ctx, command as Cmd);
    case 'ResolveGameIntervention':
      return routeResolve(ctx, command as Cmd);
  }
};
