import { mintRecordIds } from './commandSupport';
import type {
  FootballState,
  GameDayDesignation,
  GameIntervention,
  GamePlanExecutionSnapshot,
  GameSession,
  GameSessionDirective,
} from './football';
import { scheduledGameProblems } from './footballCalendar';
import { requireFootballRules } from './footballRules';
import {
  createInitialGameState,
  designationProblems,
  type GameOrganizations,
} from './gameState';
import { isValidId, type EntityId, type RecordId } from './ids';
import type { LeagueRulesetManifest } from './ruleset';
import type { FootballWorld } from './world';

export class GameSessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameSessionError';
  }
}

const fail = (message: string): never => {
  throw new GameSessionError(message);
};

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const unique = (values: readonly string[]): boolean =>
  new Set(values).size === values.length;
const isNonNegativeInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;

const fixturePlans = (
  world: Pick<FootballWorld, 'football'>,
  fixtureId: RecordId,
  orgs: GameOrganizations,
): readonly [GamePlanExecutionSnapshot, GamePlanExecutionSnapshot] => {
  const home = world.football.gamePlans.filter(
    (plan) =>
      plan.fixtureId === fixtureId &&
      plan.organizationId === orgs.homeOrganizationId,
  );
  const away = world.football.gamePlans.filter(
    (plan) =>
      plan.fixtureId === fixtureId &&
      plan.organizationId === orgs.awayOrganizationId,
  );
  if (home.length !== 1 || away.length !== 1)
    return fail(
      `fixture ${fixtureId} needs exactly one committed game plan for each club`,
    );
  return [home[0]!, away[0]!];
};

const fixtureDesignationIds = (
  world: Pick<FootballWorld, 'football'>,
  fixtureId: RecordId,
): readonly RecordId[] =>
  world.football.designations
    .filter((designation) => designation.fixtureId === fixtureId)
    .map((designation) => designation.id)
    .sort(byText);

/**
 * Creates the pure initial continuation record. The game id is reserved first so the
 * compatibility ResolveScheduledGame path can preserve Package E's existing game-id order.
 * No world state is mutated and no gameplay RNG is consumed.
 */
export const createInitialGameSession = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  fixtureId: string,
): {
  readonly session: GameSession;
  readonly gameId: RecordId;
  readonly nextRecord: number;
} => {
  const problems = scheduledGameProblems(world, fixtureId);
  if (problems.length > 0) fail(problems.join('; '));
  if (
    world.football.gameSessions.some(
      (session) => session.fixtureId === fixtureId,
    )
  )
    fail(`fixture ${fixtureId} already has a live game session`);

  const fixture = world.football.fixtures.find(
    (candidate) => candidate.id === fixtureId,
  )!;
  const rules = requireFootballRules(ruleset);
  const orgs: GameOrganizations = {
    homeOrganizationId: fixture.homeOrganizationId,
    awayOrganizationId: fixture.awayOrganizationId,
  };
  const designationIssues = designationProblems({
    rules,
    orgs,
    fixtureId: fixture.id,
    designations: world.football.designations,
  });
  if (designationIssues.length > 0) fail(designationIssues.join('; '));
  const [homePlan, awayPlan] = fixturePlans(world, fixture.id, orgs);
  const minted = mintRecordIds(world, 2);
  const gameId = minted.ids[0]!;
  const sessionId = minted.ids[1]!;
  const draws = world.rng.draws;
  const session: GameSession = {
    id: sessionId,
    fixtureId: fixture.id,
    gameId,
    homeOrganizationId: fixture.homeOrganizationId,
    awayOrganizationId: fixture.awayOrganizationId,
    status: 'in_progress',
    gameState: createInitialGameState(
      rules,
      orgs,
      fixture.id,
      fixture.awayOrganizationId,
    ),
    gamePlanSnapshotIds: [homePlan.id, awayPlan.id],
    designationIds: fixtureDesignationIds(world, fixture.id),
    rngDrawStart: draws,
    rngDraws: draws,
    segmentCount: 0,
    directiveIds: [],
    pendingInterventionId: null,
    createdAt: world.simDate,
    updatedAt: world.simDate,
  };
  return { session, gameId, nextRecord: minted.next };
};

const workloadFor = (session: GameSession, playerId: EntityId): number =>
  session.gameState.workloadByPlayer.find(
    (entry) => entry.playerId === playerId,
  )?.workloadUnits ?? 0;

const directiveForId = (
  world: Pick<FootballWorld, 'football'>,
  session: GameSession,
  directiveId: RecordId,
): GameSessionDirective => {
  const matches = world.football.gameInterventions.filter(
    (intervention) =>
      intervention.sessionId === session.id &&
      intervention.status === 'resolved' &&
      intervention.directive?.id === directiveId,
  );
  if (matches.length !== 1 || matches[0]!.directive === null)
    return fail(
      `session ${session.id} directive ${directiveId} does not resolve to exactly one intervention`,
    );
  return matches[0]!.directive;
};

const activeDirectives = (
  world: Pick<FootballWorld, 'football'>,
  session: GameSession,
): readonly GameSessionDirective[] => {
  if (!unique(session.directiveIds))
    fail(`session ${session.id} contains duplicate directive ids`);
  const nextPlaySequence = session.gameState.playsResolved + 1;
  return session.directiveIds
    .map((id) => directiveForId(world, session, id))
    .filter(
      (directive) => directive.effectiveFromPlaySequence <= nextPlaySequence,
    )
    .sort(
      (a, b) =>
        a.effectiveFromPlaySequence - b.effectiveFromPlaySequence ||
        byText(a.id, b.id),
    );
};

const applyReplacementRole = (
  designations: readonly GameDayDesignation[],
  session: GameSession,
  directive: GameSessionDirective & {
    readonly effect: Extract<
      GameSessionDirective['effect'],
      { readonly kind: 'replacement_role' }
    >;
  },
): readonly GameDayDesignation[] => {
  const effect = directive.effect;
  const eligible = designations
    .filter(
      (designation) =>
        designation.fixtureId === session.fixtureId &&
        designation.organizationId === directive.organizationId &&
        designation.status === 'active' &&
        designation.unitKey === effect.unitKey &&
        designation.roleKey === effect.roleKey,
    )
    .sort(
      (a, b) =>
        (a.depthOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.depthOrder ?? Number.MAX_SAFE_INTEGER) || byText(a.id, b.id),
    );
  const preferred = eligible.find(
    (designation) => designation.playerId === effect.preferredPlayerId,
  );
  if (preferred === undefined) return designations;
  const ordered = [
    preferred,
    ...eligible.filter((row) => row.id !== preferred.id),
  ];
  const depthById = new Map(ordered.map((row, index) => [row.id, index + 1]));
  return designations.map((designation) => {
    const depth = depthById.get(designation.id);
    return depth === undefined
      ? designation
      : { ...designation, depthOrder: depth };
  });
};

/**
 * Project the immutable Package E pregame state through resolved prospective directives.
 * It reads no latent roster/development/medical truth and mutates no source record.
 */
export const footballForGameSession = (
  world: Pick<FootballWorld, 'football'>,
  session: GameSession,
): FootballState => {
  let designations: readonly GameDayDesignation[] = world.football.designations;
  let gamePlans: readonly GamePlanExecutionSnapshot[] =
    world.football.gamePlans;

  for (const directive of activeDirectives(world, session)) {
    const effect = directive.effect;
    if (effect.kind === 'remove_player') {
      designations = designations.filter(
        (designation) =>
          !(
            designation.fixtureId === session.fixtureId &&
            designation.organizationId === directive.organizationId &&
            designation.playerId === effect.playerId
          ),
      );
      continue;
    }
    if (effect.kind === 'workload_cap') {
      if (workloadFor(session, effect.playerId) >= effect.maxLoadUnits)
        designations = designations.filter(
          (designation) =>
            !(
              designation.fixtureId === session.fixtureId &&
              designation.organizationId === directive.organizationId &&
              designation.playerId === effect.playerId
            ),
        );
      continue;
    }
    if (effect.kind === 'replacement_role') {
      designations = applyReplacementRole(designations, session, {
        ...directive,
        effect,
      });
      continue;
    }
    gamePlans = gamePlans.map((plan) =>
      plan.fixtureId === session.fixtureId &&
      plan.organizationId === directive.organizationId &&
      plan.personnelPreferenceKeys.includes(effect.personnelPreferenceKey)
        ? { ...plan, personnelPreferenceKeys: [effect.personnelPreferenceKey] }
        : plan,
    );
  }

  return { ...world.football, designations, gamePlans };
};

const directiveProblems = (
  world: FootballWorld,
  session: GameSession,
  directive: GameSessionDirective,
  intervention: GameIntervention,
): readonly string[] => {
  const problems: string[] = [];
  if (directive.sessionId !== session.id)
    problems.push(`directive ${directive.id} has wrong session id`);
  if (directive.sourceInterventionId !== intervention.id)
    problems.push(`directive ${directive.id} has wrong source intervention`);
  if (directive.organizationId !== intervention.organizationId)
    problems.push(`directive ${directive.id} has wrong organization`);
  if (!isPositiveInt(directive.effectiveFromPlaySequence))
    problems.push(
      `directive ${directive.id} has invalid effective play sequence`,
    );
  const active = world.football.designations.filter(
    (designation) =>
      designation.fixtureId === session.fixtureId &&
      designation.organizationId === directive.organizationId &&
      designation.status === 'active',
  );
  const effect = directive.effect;
  if (effect.kind === 'workload_cap') {
    if (!isNonNegativeInt(effect.maxLoadUnits))
      problems.push(`directive ${directive.id} has invalid workload cap`);
    if (!active.some((designation) => designation.playerId === effect.playerId))
      problems.push(
        `directive ${directive.id} targets a player without an active designation`,
      );
  } else if (effect.kind === 'remove_player') {
    if (!active.some((designation) => designation.playerId === effect.playerId))
      problems.push(
        `directive ${directive.id} targets a player without an active designation`,
      );
  } else if (effect.kind === 'replacement_role') {
    if (
      !active.some(
        (designation) =>
          designation.playerId === effect.preferredPlayerId &&
          designation.unitKey === effect.unitKey &&
          designation.roleKey === effect.roleKey,
      )
    )
      problems.push(
        `directive ${directive.id} names an illegal replacement-role preference`,
      );
  } else {
    const plan = world.football.gamePlans.find(
      (candidate) =>
        candidate.fixtureId === session.fixtureId &&
        candidate.organizationId === directive.organizationId,
    );
    if (!plan?.personnelPreferenceKeys.includes(effect.personnelPreferenceKey))
      problems.push(
        `directive ${directive.id} names an uncommitted contingency`,
      );
  }
  return problems;
};

/** Every structural/continuation defect in a persisted GameSession. Pure and RNG-free. */
export const gameSessionProblems = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  session: GameSession,
): readonly string[] => {
  const problems: string[] = [];
  const fixture = world.football.fixtures.find(
    (candidate) => candidate.id === session.fixtureId,
  );
  if (!isValidId(session.id)) problems.push('session id is invalid');
  if (!isValidId(session.gameId)) problems.push('session game id is invalid');
  if (fixture === undefined)
    return [...problems, `session fixture ${session.fixtureId} is missing`];

  problems.push(...scheduledGameProblems(world, fixture.id));
  const rules = requireFootballRules(ruleset);
  const orgs: GameOrganizations = {
    homeOrganizationId: fixture.homeOrganizationId,
    awayOrganizationId: fixture.awayOrganizationId,
  };
  problems.push(
    ...designationProblems({
      rules,
      orgs,
      fixtureId: fixture.id,
      designations: world.football.designations,
    }),
  );
  if (
    session.homeOrganizationId !== fixture.homeOrganizationId ||
    session.awayOrganizationId !== fixture.awayOrganizationId
  )
    problems.push('session organizations disagree with fixture');
  if (session.gameState.fixtureId !== fixture.id)
    problems.push('session game state fixture differs from session fixture');
  if (
    session.gameState.playsResolved < 0 ||
    !Number.isSafeInteger(session.gameState.playsResolved)
  )
    problems.push('session play count is invalid');

  const homePlans = world.football.gamePlans.filter(
    (plan) =>
      plan.fixtureId === fixture.id &&
      plan.organizationId === fixture.homeOrganizationId,
  );
  const awayPlans = world.football.gamePlans.filter(
    (plan) =>
      plan.fixtureId === fixture.id &&
      plan.organizationId === fixture.awayOrganizationId,
  );
  if (homePlans.length === 1 && awayPlans.length === 1) {
    if (
      session.gamePlanSnapshotIds[0] !== homePlans[0]!.id ||
      session.gamePlanSnapshotIds[1] !== awayPlans[0]!.id
    )
      problems.push('session game-plan snapshot identity drifted');
  } else
    problems.push('session cannot resolve its immutable game-plan snapshots');
  const expectedDesignations = fixtureDesignationIds(world, fixture.id);
  const actualDesignations = [...session.designationIds].sort(byText);
  if (
    expectedDesignations.length !== actualDesignations.length ||
    expectedDesignations.some((id, index) => id !== actualDesignations[index])
  )
    problems.push('session designation identity drifted');

  if (
    !isNonNegativeInt(session.rngDrawStart) ||
    !isNonNegativeInt(session.rngDraws)
  )
    problems.push('session RNG draw counters are invalid');
  else {
    if (session.rngDraws < session.rngDrawStart)
      problems.push('session RNG draw count precedes its start');
    if (world.rng.draws !== session.rngDraws)
      problems.push('session RNG continuation differs from world RNG');
  }
  if (!isNonNegativeInt(session.segmentCount))
    problems.push('session segment count is invalid');

  const copies = world.football.gameSessions.filter(
    (candidate) => candidate.id === session.id,
  );
  if (copies.length !== 1)
    problems.push(
      'session identity is missing or duplicated in football state',
    );
  if (
    world.football.gameSessions.filter(
      (candidate) => candidate.fixtureId === session.fixtureId,
    ).length !== 1
  )
    problems.push('fixture has multiple live game sessions');
  if (
    world.football.gameSessions.some(
      (candidate) =>
        candidate.id !== session.id && candidate.gameId === session.gameId,
    )
  )
    problems.push('session game id is duplicated');
  if (
    session.status !== 'finalizing' &&
    world.football.games.some((game) => game.id === session.gameId)
  )
    problems.push(
      'in-progress session game id already belongs to a final game',
    );

  const awaiting = session.status === 'awaiting_intervention';
  if (awaiting !== (session.pendingInterventionId !== null))
    problems.push('session status and pending intervention disagree');
  if (session.status === 'finalizing' && session.gameState.status !== 'final')
    problems.push('finalizing session does not have a final game state');
  if (session.status !== 'finalizing' && session.gameState.status === 'final')
    problems.push('non-finalizing session has a final game state');
  if (session.pendingInterventionId !== null) {
    const pending = world.football.gameInterventions.filter(
      (candidate) => candidate.id === session.pendingInterventionId,
    );
    if (
      pending.length !== 1 ||
      pending[0]!.sessionId !== session.id ||
      pending[0]!.status !== 'pending'
    )
      problems.push(
        'pending intervention reference is missing or inconsistent',
      );
  }

  if (!unique(session.directiveIds))
    problems.push('session directive ids are duplicated');
  for (const directiveId of session.directiveIds) {
    const matches = world.football.gameInterventions.filter(
      (intervention) =>
        intervention.sessionId === session.id &&
        intervention.status === 'resolved' &&
        intervention.directive?.id === directiveId,
    );
    if (matches.length !== 1 || matches[0]!.directive === null) {
      problems.push(`directive ${directiveId} is missing or ambiguous`);
      continue;
    }
    problems.push(
      ...directiveProblems(world, session, matches[0]!.directive, matches[0]!),
    );
  }
  for (const intervention of world.football.gameInterventions.filter(
    (candidate) =>
      candidate.sessionId === session.id && candidate.status === 'resolved',
  )) {
    if (intervention.directive === null)
      problems.push(
        `resolved intervention ${intervention.id} lacks a directive`,
      );
    else if (!session.directiveIds.includes(intervention.directive.id))
      problems.push(
        `resolved intervention ${intervention.id} directive is not attached to session`,
      );
  }
  return problems;
};
