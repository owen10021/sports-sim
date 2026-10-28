import {
  effectiveRightsAt,
  isProtectedAt,
  validateMandateAt,
  type DecisionCategory,
} from './authority';
import type { GameIntervention } from './football';
import { legalGameInterventionActions } from './gameInterventions';
import type { EntityId } from './ids';
import type { LeagueRulesetManifest } from './ruleset';
import type { FootballWorld } from './world';

const canonicalObject = (
  value: unknown,
): value is { readonly [key: string]: unknown } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export type GameInterventionPolicyResult =
  | {
      readonly kind: 'human_action_required';
      readonly actorPersonIds: readonly EntityId[];
      readonly policyRecordIds: readonly string[];
    }
  | {
      readonly kind: 'delegated_action';
      readonly actorPersonId: EntityId;
      readonly action: string;
      readonly policyRecordIds: readonly string[];
    }
  | {
      readonly kind: 'deterministic_fallback';
      readonly actorPersonId: EntityId;
      readonly action: string;
      readonly policyRecordIds: readonly string[];
    }
  | {
      readonly kind: 'blocked_no_policy';
      readonly actorPersonIds: readonly EntityId[];
      readonly policyRecordIds: readonly string[];
    };

const categoryFor = (
  intervention: GameIntervention,
): DecisionCategory | null =>
  intervention.category === 'medical_workload'
    ? 'workload_usage'
    : intervention.category === 'emergency_personnel'
      ? 'game_day_activation'
      : intervention.category === 'organizational_directive'
        ? 'scheme'
        : null;

export const deriveGameInterventionResolutionPolicy = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  intervention: GameIntervention,
  organizationId: EntityId,
): GameInterventionPolicyResult => {
  if (
    intervention.organizationId !== organizationId ||
    intervention.status !== 'pending'
  )
    return {
      kind: 'blocked_no_policy',
      actorPersonIds: [],
      policyRecordIds: [],
    };
  const category = categoryFor(intervention);
  if (category === null)
    return {
      kind: 'blocked_no_policy',
      actorPersonIds: [],
      policyRecordIds: [],
    };

  const candidates = new Set<EntityId>();
  for (const grant of world.authority.grants)
    if (grant.organizationId === organizationId && grant.category === category)
      candidates.add(grant.personId);
  for (const mandate of world.authority.mandates)
    if (
      mandate.organizationId === organizationId &&
      mandate.category === category
    )
      candidates.add(mandate.delegatePersonId);

  const executors = [...candidates]
    .filter((personId) => {
      const rights = effectiveRightsAt(
        world,
        organizationId,
        personId,
        category,
        world.simDate,
      ).rights;
      const legalActions = legalGameInterventionActions(
        world,
        ruleset,
        intervention,
        personId,
      );
      const executableActions = legalActions.filter(
        (action) =>
          isProtectedAt(
            world,
            organizationId,
            { kind: 'game_intervention', id: intervention.id },
            { action },
            world.simDate,
          ).length === 0,
      );
      return rights.includes('execute') && executableActions.length > 0;
    })
    .sort();

  const executorSet = new Set(executors);
  const policyRecordIds = [
    ...world.authority.grants
      .filter(
        (grant) =>
          executorSet.has(grant.personId) &&
          grant.organizationId === organizationId &&
          grant.category === category &&
          grant.rights.includes('execute') &&
          grant.effectiveFrom <= world.simDate &&
          (grant.effectiveUntil === null ||
            world.simDate <= grant.effectiveUntil),
      )
      .map((grant) => grant.id),
    ...world.authority.mandates
      .filter((mandate) => {
        if (
          !executorSet.has(mandate.delegatePersonId) ||
          mandate.organizationId !== organizationId ||
          mandate.category !== category
        )
          return false;
        const verdict = validateMandateAt(world, mandate.id, world.simDate);
        return verdict.ok && verdict.rights.includes('execute');
      })
      .map((mandate) => mandate.id),
  ].sort();

  if (intervention.defaultPolicyRef !== null) {
    const mandate = world.authority.mandates.find(
      (row) => row.id === intervention.defaultPolicyRef,
    );
    if (
      mandate !== undefined &&
      mandate.organizationId === organizationId &&
      mandate.category === category
    ) {
      const verdict = validateMandateAt(world, mandate.id, world.simDate);
      const preferences = canonicalObject(mandate.preferences)
        ? mandate.preferences
        : null;
      const preferredAction =
        preferences !== null &&
        typeof preferences.gameInterventionAction === 'string'
          ? preferences.gameInterventionAction
          : null;
      const fallback = canonicalObject(mandate.fallback)
        ? mandate.fallback
        : null;
      const fallbackAction =
        fallback !== null && typeof fallback.gameInterventionAction === 'string'
          ? fallback.gameInterventionAction
          : null;
      const legalActions = legalGameInterventionActions(
        world,
        ruleset,
        intervention,
        mandate.delegatePersonId,
      );
      const canExecute = (action: string | null): action is string =>
        verdict.ok &&
        verdict.rights.includes('execute') &&
        action !== null &&
        legalActions.includes(action) &&
        isProtectedAt(
          world,
          organizationId,
          { kind: 'game_intervention', id: intervention.id },
          { action },
          world.simDate,
        ).length === 0;
      if (canExecute(preferredAction))
        return {
          kind: 'delegated_action',
          actorPersonId: mandate.delegatePersonId,
          action: preferredAction,
          policyRecordIds: [
            ...new Set([...policyRecordIds, mandate.id]),
          ].sort(),
        };
      if (canExecute(fallbackAction))
        return {
          kind: 'deterministic_fallback',
          actorPersonId: mandate.delegatePersonId,
          action: fallbackAction,
          policyRecordIds: [
            ...new Set([...policyRecordIds, mandate.id]),
          ].sort(),
        };
    }
  }

  return executors.length > 0
    ? {
        kind: 'human_action_required',
        actorPersonIds: executors,
        policyRecordIds,
      }
    : { kind: 'blocked_no_policy', actorPersonIds: [], policyRecordIds: [] };
};
