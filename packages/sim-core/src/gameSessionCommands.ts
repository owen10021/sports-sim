import type { CommandPayloadBase } from './audit';
import type { RouteContext, RouteOutcome } from './commandRouter';
import { bad, type Cmd } from './commandSupport';
import { createInitialGameSession, GameSessionError } from './gameSession';
import {
  resolveGameSegmentChange,
  GameSegmentResolutionError,
} from './gameSegmentResolver';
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
      return bad(
        'ResolveGameIntervention is not available until intervention directive semantics are installed',
      );
  }
};
