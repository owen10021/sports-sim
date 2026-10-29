import { describe, expect, it } from 'vitest';
import {
  WorldKernel,
  commandId,
  createInitialGameSession,
  entityId,
  fingerprintWorld,
  buildPackageGLiveGameView,
  recordId,
  type PackageFViewer,
  gameCastFramesForSession,
  worldRevision,
  type CommandEnvelope,
} from '../src/index';
import { E_FIXTURE_1, NF, NF_COACH } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const envelope = (
  id: string,
  revision: number,
  command: Record<string, unknown>,
): CommandEnvelope => ({
  commandId: commandId(id),
  expectedRevision: worldRevision(revision),
  actor: { kind: 'test_harness', id: entityId('test_harness') },
  command: command as unknown as CommandEnvelope['command'],
});

describe('Package G live game read model', () => {
  it('builds a knowledge-safe pregame view without raw session internals', () => {
    const world = selectionWorld();
    const viewer: PackageFViewer = {
      organizationId: NF.org,
      actorPersonId: NF.gm,
    };
    const before = fingerprintWorld(world);
    const view = buildPackageGLiveGameView(
      world,
      viewer,
      recordId(E_FIXTURE_1),
      RULESET,
    );
    expect(view.status).toBe('pregame');
    expect(JSON.stringify(view)).not.toContain('rngDraw');
    expect(JSON.stringify(view)).not.toContain('continuation');
    expect(fingerprintWorld(world)).toBe(before);
  });

  it('projects committed unfinished-session plays in stable order without mutating world or RNG', () => {
    const kernel = WorldKernel.fromGenesis(selectionWorld(), RULESET);
    expect(
      kernel.execute(
        envelope('start-live-view', 0, {
          type: 'StartGameSession',
          fixtureId: E_FIXTURE_1,
        }),
      ).ok,
    ).toBe(true);
    const sessionId = kernel.world.football.gameSessions[0]!.id;
    expect(
      kernel.execute(
        envelope('advance-live-view', 1, {
          type: 'AdvanceGameSession',
          sessionId,
        }),
      ).ok,
    ).toBe(true);
    const session = kernel.world.football.gameSessions[0]!;
    expect(session.status).not.toBe('finalizing');
    expect(
      kernel.world.football.games.some((game) => game.id === session.gameId),
    ).toBe(false);

    const beforeFingerprint = fingerprintWorld(kernel.world);
    const beforeRng = { ...kernel.world.rng };
    const frames = gameCastFramesForSession(kernel.world, sessionId);

    expect(frames.length).toBeGreaterThan(0);
    expect(frames.map((frame) => frame.sequence)).toEqual(
      [...frames].map((frame) => frame.sequence).sort((a, b) => a - b),
    );
    expect(frames.every((frame) => frame.gameId === session.gameId)).toBe(true);
    expect(frames.at(-1)!.terminal).toBe(false);
    expect(fingerprintWorld(kernel.world)).toBe(beforeFingerprint);
    expect(kernel.world.rng).toEqual(beforeRng);
  });

  it('distinguishes the real decision owner from an advise-only viewer', () => {
    const base = selectionWorld();
    const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
    const intervention = {
      id: recordId('rec-live-view-policy'),
      sessionId: initial.session.id,
      fixtureId: initial.session.fixtureId,
      sourcePlayId: null,
      organizationId: initial.session.homeOrganizationId,
      category: 'organizational_directive' as const,
      triggerKind: 'organizational_directive' as const,
      situationFacts: { contingencyKey: 'none' },
      sourceRecordIds: [],
      requiredRights: ['execute'],
      legalActionKeys: ['keep_current_emphasis'],
      defaultPolicyRef: null,
      status: 'pending' as const,
      resolutionReceiptId: null,
      resolvedActionKey: null,
      directive: null,
      createdAt: base.simDate,
      resolvedAt: null,
    };
    const world = {
      ...base,
      football: {
        ...base.football,
        gameSessions: [
          {
            ...initial.session,
            status: 'awaiting_intervention' as const,
            pendingInterventionId: intervention.id,
          },
        ],
        gameInterventions: [intervention],
      },
    };
    const viewer: PackageFViewer = {
      organizationId: NF.org,
      actorPersonId: NF.gm,
    };
    const view = buildPackageGLiveGameView(
      world,
      viewer,
      recordId(E_FIXTURE_1),
      RULESET,
    );
    expect(view.status).toBe('decision');
    expect(view.decision).toMatchObject({
      policyKind: 'human_action_required',
      decisionOwnerPersonIds: expect.arrayContaining([NF_COACH]),
      canExecute: false,
    });
  });

  it('projects recorded delegated policy as read-only resolution context', () => {
    const base = selectionWorld();
    const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
    const ownerGrant = base.authority.grants.find(
      (grant) =>
        grant.organizationId === NF.org &&
        grant.category === 'scheme' &&
        grant.personId !== NF_COACH &&
        grant.rights.includes('execute'),
    );
    expect(ownerGrant).toBeDefined();
    const mandateId = recordId('rec-live-view-delegated-mandate');
    const interventionId = recordId('rec-live-view-delegated');
    const world = {
      ...base,
      authority: {
        ...base.authority,
        grants: base.authority.grants.map((grant) =>
          grant.id === ownerGrant!.id
            ? { ...grant, transferable: true }
            : grant,
        ),
        mandates: [
          ...base.authority.mandates,
          {
            id: mandateId,
            organizationId: NF.org,
            delegatorPersonId: ownerGrant!.personId,
            delegatePersonId: NF_COACH,
            category: 'scheme' as const,
            scope: { scopeKeys: ['live_game'] },
            hardConstraints: {},
            preferences: { gameInterventionAction: 'keep_current_emphasis' },
            allowedRights: ['execute' as const],
            fallback: {},
            escalationRules: {},
            effectiveFrom: base.simDate,
            effectiveUntil: null,
            revision: 1,
            active: true,
          },
        ],
      },
      football: {
        ...base.football,
        gameSessions: [
          {
            ...initial.session,
            status: 'awaiting_intervention' as const,
            pendingInterventionId: interventionId,
          },
        ],
        gameInterventions: [
          {
            id: interventionId,
            sessionId: initial.session.id,
            fixtureId: initial.session.fixtureId,
            sourcePlayId: null,
            organizationId: NF.org,
            category: 'organizational_directive' as const,
            triggerKind: 'organizational_directive' as const,
            situationFacts: { contingencyKey: 'protect_lead' },
            sourceRecordIds: [],
            requiredRights: ['execute'],
            legalActionKeys: ['keep_current_emphasis'],
            defaultPolicyRef: mandateId,
            status: 'pending' as const,
            resolutionReceiptId: null,
            resolvedActionKey: null,
            directive: null,
            createdAt: base.simDate,
            resolvedAt: null,
          },
        ],
      },
    };
    const view = buildPackageGLiveGameView(
      world,
      { organizationId: NF.org, actorPersonId: NF.gm },
      recordId(E_FIXTURE_1),
      RULESET,
    );
    expect(view.decision).toMatchObject({
      policyKind: 'delegated_action',
      policyAction: 'keep_current_emphasis',
      decisionOwnerPersonIds: [NF_COACH],
      canExecute: false,
      disabledReason: 'delegated_resolution',
    });
  });

  it('does not project unrecognized private or debug intervention facts', () => {
    const base = selectionWorld();
    const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
    const intervention = {
      id: recordId('rec-live-view-private-facts'),
      sessionId: initial.session.id,
      fixtureId: initial.session.fixtureId,
      sourcePlayId: null,
      organizationId: initial.session.homeOrganizationId,
      category: 'organizational_directive' as const,
      triggerKind: 'organizational_directive' as const,
      situationFacts: {
        contingencyKey: 'protect_lead',
        latentDevelopment: 97,
        opponentPrivateGrade: 99,
        rngDraw: 0.12345,
        debugTruth: 'hidden-optimum',
      },
      sourceRecordIds: [],
      requiredRights: ['execute'],
      legalActionKeys: ['keep_current_emphasis'],
      defaultPolicyRef: null,
      status: 'pending' as const,
      resolutionReceiptId: null,
      resolvedActionKey: null,
      directive: null,
      createdAt: base.simDate,
      resolvedAt: null,
    };
    const world = {
      ...base,
      football: {
        ...base.football,
        gameSessions: [
          {
            ...initial.session,
            status: 'awaiting_intervention' as const,
            pendingInterventionId: intervention.id,
          },
        ],
        gameInterventions: [intervention],
      },
    };
    const view = buildPackageGLiveGameView(
      world,
      { organizationId: NF.org, actorPersonId: NF.gm },
      recordId(E_FIXTURE_1),
      RULESET,
    );
    const serialized = JSON.stringify(view);
    expect(serialized).toContain('protect_lead');
    expect(serialized).not.toContain('latentDevelopment');
    expect(serialized).not.toContain('opponentPrivateGrade');
    expect(serialized).not.toContain('rngDraw');
    expect(serialized).not.toContain('hidden-optimum');
  });

  it('projects deterministic fallback provenance and blocked policy fail-closed', () => {
    const base = selectionWorld();
    const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
    const ownerGrant = base.authority.grants.find(
      (grant) =>
        grant.organizationId === NF.org &&
        grant.category === 'scheme' &&
        grant.personId !== NF_COACH &&
        grant.rights.includes('execute'),
    );
    expect(ownerGrant).toBeDefined();
    const mandateId = recordId('rec-live-view-fallback-mandate');
    const interventionId = recordId('rec-live-view-fallback');
    const intervention = {
      id: interventionId,
      sessionId: initial.session.id,
      fixtureId: initial.session.fixtureId,
      sourcePlayId: null,
      organizationId: NF.org,
      category: 'organizational_directive' as const,
      triggerKind: 'organizational_directive' as const,
      situationFacts: { contingencyKey: 'protect_lead' },
      sourceRecordIds: [],
      requiredRights: ['execute'],
      legalActionKeys: ['keep_current_emphasis'],
      defaultPolicyRef: mandateId,
      status: 'pending' as const,
      resolutionReceiptId: null,
      resolvedActionKey: null,
      directive: null,
      createdAt: base.simDate,
      resolvedAt: null,
    };
    const fallbackWorld = {
      ...base,
      authority: {
        ...base.authority,
        grants: base.authority.grants.map((grant) =>
          grant.id === ownerGrant!.id
            ? { ...grant, transferable: true }
            : grant,
        ),
        mandates: [
          ...base.authority.mandates,
          {
            id: mandateId,
            organizationId: NF.org,
            delegatorPersonId: ownerGrant!.personId,
            delegatePersonId: NF_COACH,
            category: 'scheme' as const,
            scope: { scopeKeys: ['live_game'] },
            hardConstraints: {},
            preferences: {},
            allowedRights: ['execute' as const],
            fallback: { gameInterventionAction: 'keep_current_emphasis' },
            escalationRules: {},
            effectiveFrom: base.simDate,
            effectiveUntil: null,
            revision: 1,
            active: true,
          },
        ],
      },
      football: {
        ...base.football,
        gameSessions: [
          {
            ...initial.session,
            status: 'awaiting_intervention' as const,
            pendingInterventionId: interventionId,
          },
        ],
        gameInterventions: [intervention],
      },
    };
    const fallbackView = buildPackageGLiveGameView(
      fallbackWorld,
      { organizationId: NF.org, actorPersonId: NF.gm },
      recordId(E_FIXTURE_1),
      RULESET,
    );
    expect(fallbackView.decision).toMatchObject({
      policyKind: 'deterministic_fallback',
      policyAction: 'keep_current_emphasis',
      policyRecordIds: expect.arrayContaining([mandateId]),
      canExecute: false,
      disabledReason: 'automatic_fallback',
    });

    const blockedWorld = {
      ...fallbackWorld,
      authority: {
        ...fallbackWorld.authority,
        grants: fallbackWorld.authority.grants.map((grant) =>
          grant.organizationId === NF.org && grant.category === 'scheme'
            ? { ...grant, rights: ['advise' as const] }
            : grant,
        ),
        mandates: [],
      },
      football: {
        ...fallbackWorld.football,
        gameInterventions: [{ ...intervention, defaultPolicyRef: null }],
      },
    };
    const blockedView = buildPackageGLiveGameView(
      blockedWorld,
      { organizationId: NF.org, actorPersonId: NF.gm },
      recordId(E_FIXTURE_1),
      RULESET,
    );
    expect(blockedView.decision).toMatchObject({
      policyKind: 'blocked_no_policy',
      policyAction: null,
      policyRecordIds: [],
      decisionOwnerPersonIds: [],
      canExecute: false,
      disabledReason: 'blocked_no_policy',
    });
  });
});
