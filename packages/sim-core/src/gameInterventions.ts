import type { CanonicalValue } from './audit';
import { effectiveRightsAt } from './authority';
import type { FootballState, GameIntervention, GameSession } from './football';
import { requireFootballRules } from './footballRules';
import { assessFootballMedicalEpisodeAtGameTime } from './gameTimeMedical';
import { footballForGameSession } from './gameSession';
import type { EntityId, RecordId } from './ids';
import type { LeagueRulesetManifest } from './ruleset';
import type { FootballWorld } from './world';

export type GameInterventionTrigger =
  | { readonly kind: 'normal_boundary' }
  | {
      readonly kind: 'medical_workload';
      readonly organizationId: EntityId;
      readonly playerId: EntityId;
      readonly sourcePlayId: RecordId;
      readonly sourceEpisodeId: RecordId;
      readonly assessment: 'remove_from_game' | 'restrict_workload' | 'monitor';
      readonly effectiveMaxLoadUnits: number | null;
    }
  | {
      readonly kind: 'emergency_personnel';
      readonly organizationId: EntityId;
      readonly playerId: EntityId;
      readonly sourcePlayId: RecordId;
      readonly unitKey: string;
      readonly roleKey: string;
      readonly eligibleReplacementPlayerIds: readonly EntityId[];
    }
  | {
      readonly kind: 'organizational_directive';
      readonly organizationId: EntityId;
      readonly sourcePlayId: RecordId;
      readonly contingencyKey: string;
      readonly defaultPolicyRef: RecordId | null;
    };

export type GameInterventionDraft = Omit<
  GameIntervention,
  | 'id'
  | 'status'
  | 'resolutionReceiptId'
  | 'resolvedActionKey'
  | 'directive'
  | 'resolvedAt'
>;

const organizationInSession = (
  session: GameSession,
  organizationId: EntityId,
): boolean =>
  organizationId === session.homeOrganizationId ||
  organizationId === session.awayOrganizationId;

export const deriveEmergencyPersonnelTrigger = (
  projected: FootballState,
  available: FootballState,
  ruleset: LeagueRulesetManifest,
  session: GameSession,
  sourcePlayId: RecordId,
): Extract<
  GameInterventionTrigger,
  { readonly kind: 'emergency_personnel' }
> | null => {
  const rules = requireFootballRules(ruleset);
  const availableIds = new Set(
    available.designations
      .filter(
        (row) => row.fixtureId === session.fixtureId && row.status === 'active',
      )
      .map((row) => row.playerId),
  );
  const plans = projected.gamePlans.filter(
    (row) => row.fixtureId === session.fixtureId,
  );
  const requiredRole = (
    unitKey: string,
    roleKey: string,
    organizationId: EntityId,
  ): boolean => {
    const plan = plans.find((row) => row.organizationId === organizationId);
    if (plan === undefined) return false;
    return rules.concepts.some((concept) => {
      if (
        concept.side !== unitKey ||
        !plan.conceptKeys.includes(concept.conceptKey)
      )
        return false;
      return concept.formationKeys.some((formationKey) => {
        const formation = rules.formations.find(
          (row) => row.formationKey === formationKey && row.side === unitKey,
        );
        return (
          formation?.slots.some((slot) =>
            slot.eligibleRoles.includes(roleKey),
          ) ?? false
        );
      });
    });
  };

  const missing = projected.designations
    .filter(
      (row) =>
        row.fixtureId === session.fixtureId &&
        row.status === 'active' &&
        row.unitKey !== null &&
        row.roleKey !== null &&
        !availableIds.has(row.playerId) &&
        requiredRole(row.unitKey, row.roleKey, row.organizationId),
    )
    .sort(
      (a, b) =>
        (a.depthOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.depthOrder ?? Number.MAX_SAFE_INTEGER) ||
        (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0),
    );

  for (const source of missing) {
    const replacements = available.designations
      .filter(
        (row) =>
          row.fixtureId === session.fixtureId &&
          row.organizationId === source.organizationId &&
          row.status === 'active' &&
          row.playerId !== source.playerId &&
          row.unitKey === source.unitKey &&
          row.roleKey === source.roleKey &&
          row.depthOrder !== null,
      )
      .sort(
        (a, b) =>
          (a.depthOrder ?? Number.MAX_SAFE_INTEGER) -
            (b.depthOrder ?? Number.MAX_SAFE_INTEGER) ||
          (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0),
      )
      .map((row) => row.playerId);
    if (replacements.length === 0) continue;
    return {
      kind: 'emergency_personnel',
      organizationId: source.organizationId,
      playerId: source.playerId,
      sourcePlayId,
      unitKey: source.unitKey!,
      roleKey: source.roleKey!,
      eligibleReplacementPlayerIds: replacements,
    };
  }
  return null;
};

export const detectGameIntervention = (
  _world: FootballWorld,
  _ruleset: LeagueRulesetManifest,
  session: GameSession,
  trigger: GameInterventionTrigger,
): GameInterventionDraft | null => {
  if (trigger.kind === 'normal_boundary') return null;
  if (!organizationInSession(session, trigger.organizationId)) return null;

  if (trigger.kind === 'medical_workload') {
    if (trigger.assessment === 'monitor') return null;
    const legalActionKeys =
      trigger.assessment === 'remove_from_game'
        ? ['protect_remove', 'acknowledge_removal']
        : ['protect_remove', 'reduce_usage', 'continue_within_clearance'];
    return {
      sessionId: session.id,
      fixtureId: session.fixtureId,
      sourcePlayId: trigger.sourcePlayId,
      organizationId: trigger.organizationId,
      category: 'medical_workload',
      triggerKind: 'medical_workload',
      situationFacts: {
        playerId: trigger.playerId,
        assessment: trigger.assessment,
        effectiveMaxLoadUnits: trigger.effectiveMaxLoadUnits,
      },
      sourceRecordIds: [trigger.sourceEpisodeId],
      requiredRights: ['execute'],
      legalActionKeys,
      defaultPolicyRef: null,
      createdAt: _world.simDate,
    };
  }

  if (trigger.kind === 'emergency_personnel') {
    if (trigger.eligibleReplacementPlayerIds.length === 0) return null;
    return {
      sessionId: session.id,
      fixtureId: session.fixtureId,
      sourcePlayId: trigger.sourcePlayId,
      organizationId: trigger.organizationId,
      category: 'emergency_personnel',
      triggerKind: 'emergency_personnel',
      situationFacts: {
        playerId: trigger.playerId,
        unitKey: trigger.unitKey,
        roleKey: trigger.roleKey,
        eligibleReplacementPlayerIds: [
          ...trigger.eligibleReplacementPlayerIds,
        ].sort(),
      },
      sourceRecordIds: [],
      requiredRights: ['execute'],
      legalActionKeys: ['use_next_eligible', 'shift_existing_contingency'],
      defaultPolicyRef: null,
      createdAt: _world.simDate,
    };
  }

  return {
    sessionId: session.id,
    fixtureId: session.fixtureId,
    sourcePlayId: trigger.sourcePlayId,
    organizationId: trigger.organizationId,
    category: 'organizational_directive',
    triggerKind: 'organizational_directive',
    situationFacts: { contingencyKey: trigger.contingencyKey },
    sourceRecordIds: [],
    requiredRights: ['execute'],
    legalActionKeys: ['apply_existing_contingency', 'keep_current_emphasis'],
    defaultPolicyRef: trigger.defaultPolicyRef,
    createdAt: _world.simDate,
  };
};

const stable = (value: CanonicalValue): string => JSON.stringify(value);

const canonicalObject = (
  value: CanonicalValue,
): value is { readonly [key: string]: CanonicalValue } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const materiallyChangedFromPriorIntervention = (
  prior: GameIntervention,
  draft: GameInterventionDraft,
): boolean =>
  prior.sessionId !== draft.sessionId ||
  prior.organizationId !== draft.organizationId ||
  prior.category !== draft.category ||
  prior.triggerKind !== draft.triggerKind ||
  stable(prior.situationFacts) !== stable(draft.situationFacts) ||
  JSON.stringify(prior.sourceRecordIds) !==
    JSON.stringify(draft.sourceRecordIds) ||
  JSON.stringify(prior.legalActionKeys) !==
    JSON.stringify(draft.legalActionKeys) ||
  prior.defaultPolicyRef !== draft.defaultPolicyRef;

export const legalGameInterventionActions = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  intervention: GameIntervention,
  actorPersonId: EntityId,
): readonly string[] => {
  if (intervention.status !== 'pending') return [];
  const session = world.football.gameSessions.find(
    (row) => row.id === intervention.sessionId,
  );
  if (
    session === undefined ||
    session.status !== 'awaiting_intervention' ||
    session.pendingInterventionId !== intervention.id
  )
    return [];
  const category =
    intervention.category === 'medical_workload'
      ? 'workload_usage'
      : intervention.category === 'emergency_personnel'
        ? 'game_day_activation'
        : intervention.category === 'organizational_directive'
          ? 'scheme'
          : null;
  if (category === null) return [];
  const rights = effectiveRightsAt(
    world,
    intervention.organizationId,
    actorPersonId,
    category,
    world.simDate,
  ).rights;
  if (
    intervention.requiredRights.some(
      (right) => !rights.includes(right as never),
    )
  )
    return [];
  if (intervention.category === 'emergency_personnel') {
    const replacements = legalEmergencyReplacementPlayerIds(
      world,
      session,
      intervention,
    );
    return replacements.length > 0
      ? ['use_next_eligible', 'shift_existing_contingency']
      : [];
  }
  if (intervention.category === 'organizational_directive') {
    const facts = intervention.situationFacts;
    const key =
      canonicalObject(facts) && typeof facts.contingencyKey === 'string'
        ? facts.contingencyKey
        : null;
    const plan = world.football.gamePlans.find(
      (row) =>
        row.fixtureId === session.fixtureId &&
        row.organizationId === intervention.organizationId,
    );
    return key !== null && plan?.personnelPreferenceKeys.includes(key)
      ? ['apply_existing_contingency', 'keep_current_emphasis']
      : ['keep_current_emphasis'];
  }
  if (
    intervention.sourcePlayId === null ||
    intervention.sourceRecordIds.length !== 1
  )
    return [];
  const playerId =
    canonicalObject(intervention.situationFacts) &&
    typeof intervention.situationFacts.playerId === 'string'
      ? (intervention.situationFacts.playerId as EntityId)
      : null;
  if (playerId === null) return [];
  try {
    const assessmentWorld: FootballWorld = {
      ...world,
      football: {
        ...world.football,
        gameSessions: world.football.gameSessions.map((row) =>
          row.id === session.id
            ? { ...row, status: 'in_progress' as const }
            : row,
        ),
      },
    };
    const assessment = assessFootballMedicalEpisodeAtGameTime(
      assessmentWorld,
      ruleset,
      {
        sessionId: session.id,
        fixtureId: session.fixtureId,
        playId: intervention.sourcePlayId,
        playerId,
        organizationId: intervention.organizationId,
        episodeId: intervention.sourceRecordIds[0]!,
      },
    ).organizationFacts;
    return assessment.assessment === 'remove_from_game'
      ? ['protect_remove', 'acknowledge_removal']
      : assessment.assessment === 'restrict_workload'
        ? ['protect_remove', 'reduce_usage', 'continue_within_clearance']
        : [];
  } catch {
    return [];
  }
};

export const legalEmergencyReplacementPlayerIds = (
  world: FootballWorld,
  session: GameSession,
  intervention: GameIntervention,
): readonly EntityId[] => {
  if (intervention.category !== 'emergency_personnel') return [];
  const facts = intervention.situationFacts;
  if (!canonicalObject(facts)) return [];
  const sourcePlayerId =
    typeof facts.playerId === 'string' ? facts.playerId : null;
  const unitKey = typeof facts.unitKey === 'string' ? facts.unitKey : null;
  const roleKey = typeof facts.roleKey === 'string' ? facts.roleKey : null;
  if (sourcePlayerId === null || unitKey === null || roleKey === null)
    return [];
  const projected = footballForGameSession(world, session);
  return projected.designations
    .filter(
      (row) =>
        row.fixtureId === session.fixtureId &&
        row.organizationId === intervention.organizationId &&
        row.status === 'active' &&
        row.playerId !== sourcePlayerId &&
        row.unitKey === unitKey &&
        row.roleKey === roleKey &&
        row.depthOrder !== null,
    )
    .sort(
      (a, b) =>
        (a.depthOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.depthOrder ?? Number.MAX_SAFE_INTEGER) ||
        (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0),
    )
    .map((row) => row.playerId);
};

export const personnelGameSessionDirective = (
  world: FootballWorld,
  intervention: GameIntervention,
  action: string,
  directiveId: RecordId,
  preferredPlayerId?: EntityId,
): GameIntervention['directive'] => {
  if (
    intervention.category !== 'emergency_personnel' ||
    action !== 'use_next_eligible'
  )
    return null;
  const session = world.football.gameSessions.find(
    (row) => row.id === intervention.sessionId,
  );
  if (session === undefined) return null;
  const facts = intervention.situationFacts;
  if (
    !canonicalObject(facts) ||
    typeof facts.unitKey !== 'string' ||
    typeof facts.roleKey !== 'string'
  )
    return null;
  const eligible = legalEmergencyReplacementPlayerIds(
    world,
    session,
    intervention,
  );
  const preferred = preferredPlayerId ?? eligible[0];
  if (preferred === undefined || !eligible.includes(preferred)) return null;
  return {
    id: directiveId,
    sessionId: session.id,
    sourceInterventionId: intervention.id,
    organizationId: intervention.organizationId,
    effectiveFromPlaySequence: session.gameState.playsResolved + 1,
    effect: {
      kind: 'replacement_role',
      unitKey: facts.unitKey,
      roleKey: facts.roleKey,
      preferredPlayerId: preferred,
    },
  };
};

export const contingencyGameSessionDirective = (
  world: FootballWorld,
  intervention: GameIntervention,
  action: string,
  directiveId: RecordId,
): GameIntervention['directive'] => {
  if (
    intervention.category !== 'organizational_directive' ||
    action !== 'apply_existing_contingency'
  )
    return null;
  const session = world.football.gameSessions.find(
    (row) => row.id === intervention.sessionId,
  );
  const facts = intervention.situationFacts;
  const key =
    canonicalObject(facts) && typeof facts.contingencyKey === 'string'
      ? facts.contingencyKey
      : null;
  if (session === undefined || key === null) return null;
  const plan = world.football.gamePlans.find(
    (row) =>
      row.fixtureId === session.fixtureId &&
      row.organizationId === intervention.organizationId,
  );
  if (plan === undefined || !plan.personnelPreferenceKeys.includes(key))
    return null;
  return {
    id: directiveId,
    sessionId: session.id,
    sourceInterventionId: intervention.id,
    organizationId: intervention.organizationId,
    effectiveFromPlaySequence: session.gameState.playsResolved + 1,
    effect: { kind: 'contingency_emphasis', personnelPreferenceKey: key },
  };
};

export const medicalGameSessionDirective = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  intervention: GameIntervention,
  actorPersonId: EntityId,
  action: string,
  directiveId: RecordId,
): GameIntervention['directive'] => {
  if (
    !legalGameInterventionActions(
      world,
      ruleset,
      intervention,
      actorPersonId,
    ).includes(action)
  )
    return null;
  if (
    intervention.category !== 'medical_workload' ||
    intervention.sourcePlayId === null
  )
    return null;
  const session = world.football.gameSessions.find(
    (row) => row.id === intervention.sessionId,
  );
  const facts = intervention.situationFacts;
  const playerId =
    canonicalObject(facts) && typeof facts.playerId === 'string'
      ? (facts.playerId as EntityId)
      : null;
  if (
    session === undefined ||
    playerId === null ||
    intervention.sourceRecordIds.length !== 1
  )
    return null;
  const assessmentWorld: FootballWorld = {
    ...world,
    football: {
      ...world.football,
      gameSessions: world.football.gameSessions.map((row) =>
        row.id === session.id
          ? { ...row, status: 'in_progress' as const }
          : row,
      ),
    },
  };
  const assessment = assessFootballMedicalEpisodeAtGameTime(
    assessmentWorld,
    ruleset,
    {
      sessionId: session.id,
      fixtureId: session.fixtureId,
      playId: intervention.sourcePlayId,
      playerId,
      organizationId: intervention.organizationId,
      episodeId: intervention.sourceRecordIds[0]!,
    },
  ).organizationFacts;
  const currentLoad =
    session.gameState.workloadByPlayer.find((row) => row.playerId === playerId)
      ?.workloadUnits ?? 0;
  let effect: NonNullable<GameIntervention['directive']>['effect'];
  if (action === 'protect_remove' || action === 'acknowledge_removal') {
    effect = { kind: 'remove_player', playerId };
  } else {
    const clearanceCap = assessment.effectiveMaxLoadUnits;
    if (clearanceCap === null) return null;
    const maxLoadUnits =
      action === 'reduce_usage'
        ? Math.max(currentLoad, Math.floor((currentLoad + clearanceCap) / 2))
        : clearanceCap;
    effect = { kind: 'workload_cap', playerId, maxLoadUnits };
  }
  return {
    id: directiveId,
    sessionId: session.id,
    sourceInterventionId: intervention.id,
    organizationId: intervention.organizationId,
    effectiveFromPlaySequence: session.gameState.playsResolved + 1,
    effect,
  };
};
