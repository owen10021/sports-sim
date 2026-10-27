import type { CanonicalValue } from './audit';
import type { GameIntervention, GameSession } from './football';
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
