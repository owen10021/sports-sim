import {
  effectiveRightsAt,
  isProtectedAt,
  type DecisionRight,
} from './authority';
import { scheduledGameProblems } from './footballCalendar';
import type { FootballFixture, GameDayDesignation } from './football';
import { gameDayProblems, type ParsedDesignation } from './gameDay';
import type { EntityId, RecordId } from './ids';
import type { LeagueRulesetManifest } from './ruleset';
import { requireFootballRules } from './footballRules';
import type { FootballWorld } from './world';
import {
  packageFAction,
  packageFReadMeta,
  publicEntityName,
  type PackageFAction,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';
import {
  buildPackageFHealth,
  createPackageFPlayerContext,
  type PackageFAvailability,
  type PackageFHealth,
} from './packageFPlayerView';

export type PackageFGameDayProblemKind =
  | 'fixture_state'
  | 'own_game_plan'
  | 'league_readiness'
  | 'designation'
  | 'medical_clearance'
  | 'protected_constraint';

export type PackageFGameDayProblemScope =
  'resolve_game' | 'activation_change' | 'both';

export interface PackageFGameDayProblem {
  readonly id: string;
  readonly kind: PackageFGameDayProblemKind;
  readonly scope: PackageFGameDayProblemScope;
  readonly message: string;
  readonly playerId: EntityId | null;
}

export type PackageFGameDayWarningKind =
  'medical_recommendation' | 'player_preference';

export interface PackageFGameDayWarning {
  readonly id: string;
  readonly kind: PackageFGameDayWarningKind;
  readonly playerId: EntityId;
  readonly playerName: string;
  readonly message: string;
  readonly sourceRecordId: RecordId;
}

export interface PackageFGameDayMedicalPlayer {
  readonly playerId: EntityId;
  readonly playerName: string;
  readonly availability: PackageFAvailability;
  readonly needsClearance: boolean;
  readonly health: PackageFHealth;
}

export interface PackageFGameDayDesignationView {
  readonly designationId: RecordId;
  readonly playerId: EntityId;
  readonly playerName: string;
  readonly status: GameDayDesignation['status'];
  readonly unitKey: GameDayDesignation['unitKey'];
  readonly roleKey: GameDayDesignation['roleKey'];
  readonly depthOrder: GameDayDesignation['depthOrder'];
}

export interface PackageFGameDayAuthorityAction extends Omit<
  PackageFAction,
  'disabledReason'
> {
  readonly disabledReason: 'missing_right' | 'protected_constraint' | null;
}

export interface PackageFGameDayAuthorityContext {
  readonly rights: readonly DecisionRight[];
  readonly protectedConstraintIds: readonly RecordId[];
  readonly actions: readonly PackageFGameDayAuthorityAction[];
}

export interface PackageFGameDayOpponentContext {
  readonly fixtureId: RecordId;
  readonly fixtureDate: string;
  readonly homeOrganizationId: EntityId;
  readonly homeOrganizationName: string;
  readonly awayOrganizationId: EntityId;
  readonly awayOrganizationName: string;
  readonly opponentOrganizationId: EntityId;
  readonly opponentOrganizationName: string;
  readonly venue: 'home' | 'away';
}

export interface PackageFGameDayView {
  readonly meta: PackageFReadMeta;
  readonly opponent: PackageFGameDayOpponentContext;
  readonly blockingProblems: readonly PackageFGameDayProblem[];
  readonly warnings: readonly PackageFGameDayWarning[];
  readonly medicalContext: readonly PackageFGameDayMedicalPlayer[];
  readonly designationContext: readonly PackageFGameDayDesignationView[];
  readonly authorityContext: PackageFGameDayAuthorityContext;
  readonly availableActions: readonly string[];
  readonly canResolveGame: boolean;
}

const fixtureFor = (
  world: FootballWorld,
  fixtureId: RecordId,
): FootballFixture => {
  const fixture = world.football.fixtures.find(
    (candidate) => candidate.id === fixtureId,
  );
  if (fixture === undefined)
    throw new Error(`fixture ${fixtureId} does not exist`);
  return fixture;
};

const parsedDesignation = (
  designation: GameDayDesignation,
): ParsedDesignation => ({
  playerId: designation.playerId,
  status: designation.status,
  unitKey: designation.unitKey,
  roleKey: designation.roleKey,
  depthOrder: designation.depthOrder,
});

const playerFromProblem = (
  message: string,
  designations: readonly GameDayDesignation[],
): EntityId | null =>
  designations.find((designation) => message.includes(designation.playerId))
    ?.playerId ?? null;

const scheduledProblemsForViewer = (
  world: FootballWorld,
  fixture: FootballFixture,
  viewer: PackageFViewer,
): PackageFGameDayProblem[] =>
  scheduledGameProblems(world, fixture.id).map((message, index) => {
    const ownPlanProblem =
      message.includes(viewer.organizationId) && message.includes('game plan');
    const otherPlanProblem =
      message.includes('game plan') && !message.includes(viewer.organizationId);
    return {
      id: `scheduled:${index}`,
      kind: ownPlanProblem
        ? 'own_game_plan'
        : otherPlanProblem
          ? 'league_readiness'
          : 'fixture_state',
      scope: 'resolve_game',
      message: ownPlanProblem
        ? 'Your club needs exactly one committed game plan before this game can resolve.'
        : otherPlanProblem
          ? 'League game-day readiness is incomplete.'
          : message,
      playerId: null,
    } satisfies PackageFGameDayProblem;
  });

const designationProblemsForViewer = (
  world: FootballWorld,
  fixture: FootballFixture,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
  designations: readonly GameDayDesignation[],
): PackageFGameDayProblem[] => {
  if (designations.length === 0)
    return [
      {
        id: 'designation:none',
        kind: 'designation',
        scope: 'resolve_game',
        message:
          'Your club has no committed game-day designations for this fixture.',
        playerId: null,
      },
    ];
  const validationWorld: FootballWorld = {
    ...world,
    football: {
      ...world.football,
      designations: world.football.designations.filter(
        (designation) =>
          designation.fixtureId !== fixture.id ||
          designation.organizationId !== viewer.organizationId,
      ),
    },
  };
  return gameDayProblems(
    validationWorld,
    requireFootballRules(ruleset),
    fixture,
    viewer.organizationId,
    designations.map(parsedDesignation),
  ).map((message, index) => ({
    id: `designation:${index}`,
    kind: message.includes('hard medical cap')
      ? 'medical_clearance'
      : 'designation',
    scope: 'resolve_game',
    message,
    playerId: playerFromProblem(message, designations),
  }));
};

const authorityContext = (
  world: FootballWorld,
  viewer: PackageFViewer,
  fixture: FootballFixture,
): PackageFGameDayAuthorityContext => {
  const rights = effectiveRightsAt(
    world,
    viewer.organizationId,
    viewer.actorPersonId,
    'game_day_activation',
    world.simDate,
  ).rights;
  const protectedConstraints = isProtectedAt(
    world,
    viewer.organizationId,
    { kind: 'entity', id: viewer.organizationId },
    { kind: 'game_day_activation', fixtureId: fixture.id },
    world.simDate,
  );
  const make = (
    id: string,
    requiredRight: DecisionRight,
  ): PackageFGameDayAuthorityAction => {
    const base = packageFAction(
      world,
      viewer,
      id,
      'game_day_activation',
      requiredRight,
    );
    if (requiredRight === 'execute' && protectedConstraints.length > 0)
      return {
        ...base,
        enabled: false,
        disabledReason: 'protected_constraint',
      };
    return base;
  };
  return {
    rights,
    protectedConstraintIds: protectedConstraints.map(
      (constraint) => constraint.id,
    ),
    actions: [
      make('propose_game_day_activation', 'propose'),
      make('advise_game_day_activation', 'advise'),
      make('approve_game_day_activation', 'approve'),
      make('commit_game_day_activation', 'execute'),
      make('communicate_game_day_activation', 'communicate'),
    ],
  };
};

export const buildPackageFGameDayView = (
  world: FootballWorld,
  viewer: PackageFViewer,
  fixtureId: RecordId,
  ruleset: LeagueRulesetManifest,
): PackageFGameDayView => {
  const meta = packageFReadMeta(world, viewer);
  const fixture = fixtureFor(world, fixtureId);
  if (
    fixture.homeOrganizationId !== viewer.organizationId &&
    fixture.awayOrganizationId !== viewer.organizationId
  )
    throw new Error('viewer organization does not participate in this fixture');

  const ownDesignations = world.football.designations
    .filter(
      (designation) =>
        designation.fixtureId === fixture.id &&
        designation.organizationId === viewer.organizationId,
    )
    .slice()
    .sort(
      (a, b) =>
        a.playerId.localeCompare(b.playerId) ||
        String(a.unitKey).localeCompare(String(b.unitKey)) ||
        (a.depthOrder ?? 0) - (b.depthOrder ?? 0) ||
        a.id.localeCompare(b.id),
    );
  const playerIds = [
    ...new Set(ownDesignations.map((designation) => designation.playerId)),
  ];
  const playerContext = createPackageFPlayerContext(world, viewer, ruleset);
  const medicalContext = playerIds.map(
    (playerId): PackageFGameDayMedicalPlayer => {
      const health = buildPackageFHealth(playerContext, playerId);
      return {
        playerId,
        playerName: publicEntityName(world, playerId),
        availability: health.availability,
        needsClearance: health.needsClearance,
        health: health.health,
      };
    },
  );

  const warnings: PackageFGameDayWarning[] = [];
  for (const player of medicalContext) {
    for (const episode of player.health.episodes)
      for (const recommendation of episode.recommendations)
        if (recommendation.participation !== 'full')
          warnings.push({
            id: `medical-recommendation:${recommendation.recommendationId}`,
            kind: 'medical_recommendation',
            playerId: player.playerId,
            playerName: player.playerName,
            message: `${recommendation.medicalName} recommends ${recommendation.participation} participation${recommendation.maxLoadUnits === null ? '' : ` with a ${recommendation.maxLoadUnits}-unit maximum`}.`,
            sourceRecordId: recommendation.recommendationId,
          });
    for (const preference of player.health.preferences)
      if (preference.preference !== 'willing')
        warnings.push({
          id: `player-preference:${preference.preferenceId}`,
          kind: 'player_preference',
          playerId: player.playerId,
          playerName: player.playerName,
          message:
            preference.preference === 'unwilling'
              ? 'The player has communicated that he is unwilling to participate.'
              : 'The player has communicated a preference for limited participation.',
          sourceRecordId: preference.preferenceId,
        });
  }

  const authority = authorityContext(world, viewer, fixture);
  const blockingProblems = [
    ...scheduledProblemsForViewer(world, fixture, viewer),
    ...designationProblemsForViewer(
      world,
      fixture,
      viewer,
      ruleset,
      ownDesignations,
    ),
    ...authority.protectedConstraintIds.map(
      (constraintId): PackageFGameDayProblem => ({
        id: `protected:${constraintId}`,
        kind: 'protected_constraint',
        scope: 'activation_change',
        message:
          'A protected organizational constraint currently prevents changing the game-day activation.',
        playerId: null,
      }),
    ),
  ];
  const canResolveGame = !blockingProblems.some(
    (problem) => problem.scope === 'resolve_game' || problem.scope === 'both',
  );
  const availableActions = authority.actions
    .filter((action) => action.enabled)
    .map((action) => action.id);
  if (canResolveGame) availableActions.push('resolve_scheduled_game');

  const opponentOrganizationId =
    fixture.homeOrganizationId === viewer.organizationId
      ? fixture.awayOrganizationId
      : fixture.homeOrganizationId;
  return {
    meta,
    opponent: {
      fixtureId: fixture.id,
      fixtureDate: fixture.fixtureDate,
      homeOrganizationId: fixture.homeOrganizationId,
      homeOrganizationName: publicEntityName(world, fixture.homeOrganizationId),
      awayOrganizationId: fixture.awayOrganizationId,
      awayOrganizationName: publicEntityName(world, fixture.awayOrganizationId),
      opponentOrganizationId,
      opponentOrganizationName: publicEntityName(world, opponentOrganizationId),
      venue:
        fixture.homeOrganizationId === viewer.organizationId ? 'home' : 'away',
    },
    blockingProblems,
    warnings,
    medicalContext,
    designationContext: ownDesignations.map((designation) => ({
      designationId: designation.id,
      playerId: designation.playerId,
      playerName: publicEntityName(world, designation.playerId),
      status: designation.status,
      unitKey: designation.unitKey,
      roleKey: designation.roleKey,
      depthOrder: designation.depthOrder,
    })),
    authorityContext: authority,
    availableActions,
    canResolveGame,
  };
};
