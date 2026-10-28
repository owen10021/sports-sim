import { describe, expect, it } from 'vitest';
import {
  createInitialGameSession,
  deriveGameInterventionResolutionPolicy,
  type FootballWorld,
  type GameIntervention,
} from '../src/index';
import { recordId } from '../src/ids';
import { E_FIXTURE_1, NF_COACH, SP, SP_COACH } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const pendingDirective = (): {
  world: FootballWorld;
  intervention: GameIntervention;
} => {
  const base = selectionWorld();
  const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
  const intervention: GameIntervention = {
    id: recordId('rec-policy-intervention'),
    sessionId: initial.session.id,
    fixtureId: initial.session.fixtureId,
    sourcePlayId: null,
    organizationId: initial.session.homeOrganizationId,
    category: 'organizational_directive',
    triggerKind: 'organizational_directive',
    situationFacts: { contingencyKey: 'none' },
    sourceRecordIds: [],
    requiredRights: ['execute'],
    legalActionKeys: ['keep_current_emphasis'],
    defaultPolicyRef: null,
    status: 'pending',
    resolutionReceiptId: null,
    resolvedActionKey: null,
    directive: null,
    createdAt: base.simDate,
    resolvedAt: null,
  };
  return {
    intervention,
    world: {
      ...base,
      football: {
        ...base.football,
        gameSessions: [
          {
            ...initial.session,
            status: 'awaiting_intervention',
            pendingInterventionId: intervention.id,
          },
        ],
        gameInterventions: [intervention],
      },
    },
  };
};

describe('game intervention resolution policy', () => {
  it('requires a real executor instead of treating advise-only authority as execution', () => {
    const { world, intervention } = pendingDirective();
    const adviseOnly: FootballWorld = {
      ...world,
      authority: {
        ...world.authority,
        grants: world.authority.grants.map((g) =>
          g.organizationId === intervention.organizationId &&
          g.category === 'scheme'
            ? { ...g, rights: ['advise'] }
            : g,
        ),
      },
    };
    expect(
      deriveGameInterventionResolutionPolicy(
        adviseOnly,
        RULESET,
        intervention,
        intervention.organizationId,
      ),
    ).toMatchObject({ kind: 'blocked_no_policy' });
  });

  it('fails closed when every otherwise-legal action is protected', () => {
    const { world, intervention } = pendingDirective();
    const protectedWorld: FootballWorld = {
      ...world,
      authority: {
        ...world.authority,
        protectedConstraints: [
          ...world.authority.protectedConstraints,
          {
            id: recordId('rec-policy-protected-action'),
            organizationId: intervention.organizationId,
            subject: { kind: 'game_intervention', id: intervention.id },
            prohibitedChange: { action: 'keep_current_emphasis' },
            originRecordId: null,
            effectiveFrom: world.simDate,
            effectiveUntil: null,
            amendableByPersonIds: [],
            revision: 1,
            active: true,
          },
        ],
      },
    };
    expect(
      deriveGameInterventionResolutionPolicy(
        protectedWorld,
        RULESET,
        intervention,
        intervention.organizationId,
      ),
    ).toMatchObject({ kind: 'blocked_no_policy' });
  });

  it('identifies a current direct executor as a human-owned decision without inventing a fallback', () => {
    const { world, intervention } = pendingDirective();
    const policy = deriveGameInterventionResolutionPolicy(
      world,
      RULESET,
      intervention,
      intervention.organizationId,
    );
    expect(policy.kind).toBe('human_action_required');
    if (policy.kind === 'human_action_required') {
      expect(policy.actorPersonIds).toContain(NF_COACH);
      const coachGrant = world.authority.grants.find(
        (grant) =>
          grant.personId === NF_COACH &&
          grant.organizationId === intervention.organizationId &&
          grant.category === 'scheme' &&
          grant.rights.includes('execute'),
      );
      expect(coachGrant).toBeDefined();
      expect(policy.policyRecordIds).toContain(coachGrant!.id);
    }
  });

  it('uses an explicit active mandate decision preference as a delegated action', () => {
    const { world, intervention } = pendingDirective();
    const ownerGrant = world.authority.grants.find(
      (grant) =>
        grant.organizationId === intervention.organizationId &&
        grant.category === 'scheme' &&
        grant.personId !== NF_COACH &&
        grant.rights.includes('execute'),
    );
    expect(ownerGrant).toBeDefined();
    const mandateId = recordId('rec-policy-delegated-mandate');
    const delegatedWorld: FootballWorld = {
      ...world,
      authority: {
        ...world.authority,
        grants: world.authority.grants.map((grant) =>
          grant.id === ownerGrant!.id
            ? { ...grant, transferable: true }
            : grant,
        ),
        mandates: [
          ...world.authority.mandates,
          {
            id: mandateId,
            organizationId: intervention.organizationId,
            delegatorPersonId: ownerGrant!.personId,
            delegatePersonId: NF_COACH,
            category: 'scheme',
            scope: { scopeKeys: ['live_game'] },
            hardConstraints: {},
            preferences: { gameInterventionAction: 'keep_current_emphasis' },
            allowedRights: ['execute'],
            fallback: {},
            escalationRules: {},
            effectiveFrom: world.simDate,
            effectiveUntil: null,
            revision: 1,
            active: true,
          },
        ],
      },
    };
    const delegatedIntervention: GameIntervention = {
      ...intervention,
      defaultPolicyRef: mandateId,
    };
    expect(
      deriveGameInterventionResolutionPolicy(
        delegatedWorld,
        RULESET,
        delegatedIntervention,
        delegatedIntervention.organizationId,
      ),
    ).toMatchObject({
      kind: 'delegated_action',
      actorPersonId: NF_COACH,
      action: 'keep_current_emphasis',
      policyRecordIds: expect.arrayContaining([mandateId]),
    });
  });

  it('uses an explicit active mandate fallback instead of pausing for a delegated decision', () => {
    const { world, intervention } = pendingDirective();
    const ownerGrant = world.authority.grants.find(
      (grant) =>
        grant.organizationId === intervention.organizationId &&
        grant.category === 'scheme' &&
        grant.personId !== NF_COACH &&
        grant.rights.includes('execute'),
    );
    expect(ownerGrant).toBeDefined();
    const mandateId = recordId('rec-policy-fallback-mandate');
    const delegatedWorld: FootballWorld = {
      ...world,
      authority: {
        ...world.authority,
        grants: world.authority.grants.map((grant) =>
          grant.id === ownerGrant!.id
            ? { ...grant, transferable: true }
            : grant,
        ),
        mandates: [
          ...world.authority.mandates,
          {
            id: mandateId,
            organizationId: intervention.organizationId,
            delegatorPersonId: ownerGrant!.personId,
            delegatePersonId: NF_COACH,
            category: 'scheme',
            scope: { scopeKeys: ['live_game'] },
            hardConstraints: {},
            preferences: {},
            allowedRights: ['execute'],
            fallback: { gameInterventionAction: 'keep_current_emphasis' },
            escalationRules: {},
            effectiveFrom: world.simDate,
            effectiveUntil: null,
            revision: 1,
            active: true,
          },
        ],
      },
    };
    const delegatedIntervention: GameIntervention = {
      ...intervention,
      defaultPolicyRef: mandateId,
    };
    const policy = deriveGameInterventionResolutionPolicy(
      delegatedWorld,
      RULESET,
      delegatedIntervention,
      delegatedIntervention.organizationId,
    );
    expect(policy).toMatchObject({
      kind: 'deterministic_fallback',
      actorPersonId: NF_COACH,
      action: 'keep_current_emphasis',
    });
    if (policy.kind === 'deterministic_fallback')
      expect(policy.policyRecordIds).toContain(mandateId);
  });

  it('revalidates authority at resolution time instead of preserving a revoked executor', () => {
    const { world, intervention } = pendingDirective();
    const revoked: FootballWorld = {
      ...world,
      authority: {
        ...world.authority,
        grants: world.authority.grants.map((grant) =>
          grant.personId === NF_COACH &&
          grant.organizationId === intervention.organizationId &&
          grant.category === 'scheme'
            ? { ...grant, rights: ['advise'] }
            : grant,
        ),
      },
    };
    const policy = deriveGameInterventionResolutionPolicy(
      revoked,
      RULESET,
      intervention,
      intervention.organizationId,
    );
    if (policy.kind === 'human_action_required')
      expect(policy.actorPersonIds).not.toContain(NF_COACH);
    else if (
      policy.kind === 'delegated_action' ||
      policy.kind === 'deterministic_fallback'
    )
      expect(policy.actorPersonId).not.toBe(NF_COACH);
    else expect(policy.kind).toBe('blocked_no_policy');
  });

  it('fails closed when no current executor or recorded fallback can resolve the intervention', () => {
    const { world, intervention } = pendingDirective();
    const noExecution: FootballWorld = {
      ...world,
      authority: {
        ...world.authority,
        grants: world.authority.grants.map((grant) =>
          grant.organizationId === intervention.organizationId &&
          grant.category === 'scheme'
            ? { ...grant, rights: ['advise'] }
            : grant,
        ),
      },
    };
    expect(
      deriveGameInterventionResolutionPolicy(
        noExecution,
        RULESET,
        intervention,
        intervention.organizationId,
      ),
    ).toEqual({
      kind: 'blocked_no_policy',
      actorPersonIds: [],
      policyRecordIds: [],
    });
  });

  it('uses the same organization-visible legality path for the CPU-side organization', () => {
    const { world, intervention } = pendingDirective();
    const cpuIntervention: GameIntervention = {
      ...intervention,
      id: recordId('rec-policy-cpu-intervention'),
      organizationId: SP.org,
    };
    const cpuWorld: FootballWorld = {
      ...world,
      football: {
        ...world.football,
        gameSessions: world.football.gameSessions.map((session) =>
          session.id === cpuIntervention.sessionId
            ? { ...session, pendingInterventionId: cpuIntervention.id }
            : session,
        ),
      },
    };
    const cpuPolicy = deriveGameInterventionResolutionPolicy(
      cpuWorld,
      RULESET,
      cpuIntervention,
      SP.org,
    );
    expect(cpuPolicy.kind).toBe('human_action_required');
    if (cpuPolicy.kind === 'human_action_required')
      expect(cpuPolicy.actorPersonIds).toContain(SP_COACH);
  });
});
