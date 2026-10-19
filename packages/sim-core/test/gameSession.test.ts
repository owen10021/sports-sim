import { describe, expect, it } from 'vitest';
import { mintRecordIds } from '../src/commandSupport';
import {
  createInitialGameSession,
  footballForGameSession,
  gameSessionProblems,
  recordId,
  type FootballWorld,
  type GameIntervention,
  type GameSession,
  type GameSessionDirective,
} from '../src/index';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const attachDirective = (
  world: FootballWorld,
  session: GameSession,
  directive: GameSessionDirective,
): { readonly world: FootballWorld; readonly session: GameSession } => {
  const interventionId = directive.sourceInterventionId;
  const intervention: GameIntervention = {
    id: interventionId,
    sessionId: session.id,
    fixtureId: session.fixtureId,
    sourcePlayId: null,
    organizationId: directive.organizationId,
    category: 'test_directive',
    triggerKind: 'test',
    situationFacts: {},
    sourceRecordIds: [],
    requiredRights: [],
    legalActionKeys: ['test_action'],
    defaultPolicyRef: null,
    status: 'resolved',
    resolutionReceiptId: recordId(`receipt-${directive.id}`),
    resolvedActionKey: 'test_action',
    directive,
    createdAt: world.simDate,
    resolvedAt: world.simDate,
  };
  const nextSession: GameSession = {
    ...session,
    directiveIds: [...session.directiveIds, directive.id],
  };
  return {
    session: nextSession,
    world: {
      ...world,
      football: {
        ...world.football,
        gameSessions: [nextSession],
        gameInterventions: [...world.football.gameInterventions, intervention],
      },
    },
  };
};

describe('initial GameSession state', () => {
  it('reserves stable game/session identity without changing RNG or source world bytes', () => {
    const world = selectionWorld();
    const before = JSON.stringify(world);
    const a = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const b = createInitialGameSession(world, RULESET, E_FIXTURE_1);

    expect(a).toEqual(b);
    expect(a.gameId).toBe(a.session.gameId);
    expect(a.session.id).not.toBe(a.gameId);
    expect(a.nextRecord).toBeGreaterThan(world.nextIds.record);
    expect(a.session.rngDrawStart).toBe(world.rng.draws);
    expect(a.session.rngDraws).toBe(world.rng.draws);
    expect(a.session.segmentCount).toBe(0);
    expect(a.session.directiveIds).toEqual([]);
    expect(a.session.pendingInterventionId).toBeNull();
    expect(a.session.gameState.playsResolved).toBe(0);
    expect(JSON.stringify(world)).toBe(before);
    expect(world.rng.draws).toBe(a.session.rngDraws);

    const stored: FootballWorld = {
      ...world,
      football: { ...world.football, gameSessions: [a.session] },
    };
    expect(gameSessionProblems(stored, RULESET, a.session)).toEqual([]);
  });

  it('keeps reserved live-game identities out of the global record allocator', () => {
    const world = selectionWorld();
    const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const directiveId = recordId(
      `rec-${String(initial.nextRecord).padStart(6, '0')}`,
    );
    const interventionId = recordId(
      `rec-${String(initial.nextRecord + 1).padStart(6, '0')}`,
    );
    const intervention: GameIntervention = {
      id: interventionId,
      sessionId: initial.session.id,
      fixtureId: initial.session.fixtureId,
      sourcePlayId: null,
      organizationId: initial.session.homeOrganizationId,
      category: 'allocator_test',
      triggerKind: 'test',
      situationFacts: {},
      sourceRecordIds: [],
      requiredRights: [],
      legalActionKeys: ['test_action'],
      defaultPolicyRef: null,
      status: 'resolved',
      resolutionReceiptId: null,
      resolvedActionKey: 'test_action',
      directive: {
        id: directiveId,
        sessionId: initial.session.id,
        sourceInterventionId: interventionId,
        organizationId: initial.session.homeOrganizationId,
        effectiveFromPlaySequence: 1,
        effect: {
          kind: 'contingency_emphasis',
          personnelPreferenceKey: 'personnel_11',
        },
      },
      createdAt: world.simDate,
      resolvedAt: world.simDate,
    };
    const gameNumber = Number(String(initial.gameId).slice('rec-'.length));
    const rewound: FootballWorld = {
      ...world,
      nextIds: { ...world.nextIds, record: gameNumber },
      football: {
        ...world.football,
        gameSessions: [initial.session],
        gameInterventions: [intervention],
      },
    };
    const minted = mintRecordIds(rewound, 1).ids[0]!;
    expect(minted).not.toBe(initial.gameId);
    expect(minted).not.toBe(initial.session.id);
    expect(minted).not.toBe(interventionId);
    expect(minted).not.toBe(directiveId);
  });
  it('rejects a duplicate active session and a fixture that is already final', () => {
    const world = selectionWorld();
    const first = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const withSession: FootballWorld = {
      ...world,
      football: { ...world.football, gameSessions: [first.session] },
    };
    expect(() =>
      createInitialGameSession(withSession, RULESET, E_FIXTURE_1),
    ).toThrow(/session/i);

    const finalWorld: FootballWorld = {
      ...world,
      football: {
        ...world.football,
        fixtures: world.football.fixtures.map((fixture) =>
          fixture.id === E_FIXTURE_1
            ? {
                ...fixture,
                status: 'final' as const,
                finalGameId: recordId('already-final-game'),
              }
            : fixture,
        ),
      },
    };
    expect(() =>
      createInitialGameSession(finalWorld, RULESET, E_FIXTURE_1),
    ).toThrow(/final|scheduled/i);
  });
});

describe('prospective GameSession directive overlay', () => {
  it('removes a player only from the effective next-play boundary and never rewrites designations', () => {
    const world = selectionWorld();
    const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const player = world.football.designations.find(
      (d) =>
        d.fixtureId === E_FIXTURE_1 &&
        d.organizationId === initial.session.homeOrganizationId &&
        d.status === 'active' &&
        d.unitKey === 'offense',
    )!;
    const originalBytes = JSON.stringify(world.football.designations);
    const directive: GameSessionDirective = {
      id: recordId('directive-remove-player'),
      sourceInterventionId: recordId('intervention-remove-player'),
      sessionId: initial.session.id,
      organizationId: player.organizationId,
      effectiveFromPlaySequence: 2,
      effect: { kind: 'remove_player', playerId: player.playerId },
    };
    const attached = attachDirective(world, initial.session, directive);

    const beforeBoundary = footballForGameSession(
      attached.world,
      attached.session,
    );
    expect(
      beforeBoundary.designations.some((d) => d.playerId === player.playerId),
    ).toBe(true);

    const afterBoundary: GameSession = {
      ...attached.session,
      gameState: { ...attached.session.gameState, playsResolved: 1 },
    };
    const projected = footballForGameSession(attached.world, afterBoundary);
    expect(
      projected.designations.some((d) => d.playerId === player.playerId),
    ).toBe(false);
    expect(JSON.stringify(world.football.designations)).toBe(originalBytes);
  });

  it('applies absolute workload caps and legal replacement-role preference prospectively', () => {
    const world = selectionWorld();
    const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const sameRole = world.football.designations
      .filter(
        (d) =>
          d.fixtureId === E_FIXTURE_1 &&
          d.organizationId === initial.session.homeOrganizationId &&
          d.status === 'active' &&
          d.unitKey === 'offense' &&
          d.roleKey !== null,
      )
      .filter((candidate, _index, all) =>
        all.some(
          (other) =>
            other.id !== candidate.id && other.roleKey === candidate.roleKey,
        ),
      )
      .sort((a, b) => (a.depthOrder ?? 0) - (b.depthOrder ?? 0));
    expect(sameRole.length).toBeGreaterThanOrEqual(2);
    const current = sameRole[0]!;
    const preferred = sameRole.find(
      (d) => d.roleKey === current.roleKey && d.id !== current.id,
    )!;

    const cap: GameSessionDirective = {
      id: recordId('directive-cap-player'),
      sourceInterventionId: recordId('intervention-cap-player'),
      sessionId: initial.session.id,
      organizationId: current.organizationId,
      effectiveFromPlaySequence: 1,
      effect: {
        kind: 'workload_cap',
        playerId: current.playerId,
        maxLoadUnits: 5,
      },
    };
    let attached = attachDirective(world, initial.session, cap);
    const rolePreference: GameSessionDirective = {
      id: recordId('directive-role-preference'),
      sourceInterventionId: recordId('intervention-role-preference'),
      sessionId: initial.session.id,
      organizationId: current.organizationId,
      effectiveFromPlaySequence: 1,
      effect: {
        kind: 'replacement_role',
        unitKey: current.unitKey!,
        roleKey: current.roleKey!,
        preferredPlayerId: preferred.playerId,
      },
    };
    attached = attachDirective(
      attached.world,
      attached.session,
      rolePreference,
    );
    const session: GameSession = {
      ...attached.session,
      gameState: {
        ...attached.session.gameState,
        workloadByPlayer: [{ playerId: current.playerId, workloadUnits: 5 }],
      },
    };
    const projected = footballForGameSession(attached.world, session);
    expect(
      projected.designations.some((d) => d.playerId === current.playerId),
    ).toBe(false);
    expect(
      projected.designations.find((d) => d.playerId === preferred.playerId)
        ?.depthOrder,
    ).toBe(1);
    expect(
      world.football.designations.find((d) => d.playerId === preferred.playerId)
        ?.depthOrder,
    ).toBe(preferred.depthOrder);
  });

  it('narrows emphasis only to an already-committed personnel contingency without rewriting the plan', () => {
    const raw = selectionWorld();
    const home = raw.football.fixtures.find(
      (f) => f.id === E_FIXTURE_1,
    )!.homeOrganizationId;
    const world: FootballWorld = {
      ...raw,
      football: {
        ...raw.football,
        gamePlans: raw.football.gamePlans.map((plan) =>
          plan.organizationId === home
            ? {
                ...plan,
                personnelPreferenceKeys: ['personnel_11', 'personnel_21'],
              }
            : plan,
        ),
      },
    };
    const planBytes = JSON.stringify(world.football.gamePlans);
    const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const directive: GameSessionDirective = {
      id: recordId('directive-contingency'),
      sourceInterventionId: recordId('intervention-contingency'),
      sessionId: initial.session.id,
      organizationId: home,
      effectiveFromPlaySequence: 1,
      effect: {
        kind: 'contingency_emphasis',
        personnelPreferenceKey: 'personnel_21',
      },
    };
    const attached = attachDirective(world, initial.session, directive);
    const projected = footballForGameSession(attached.world, attached.session);
    expect(
      projected.gamePlans.find((plan) => plan.organizationId === home)
        ?.personnelPreferenceKeys,
    ).toEqual(['personnel_21']);
    expect(JSON.stringify(world.football.gamePlans)).toBe(planBytes);
  });

  it('reports broken directive and pending-intervention references instead of repairing them', () => {
    const world = selectionWorld();
    const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const broken: GameSession = {
      ...clone(initial.session),
      status: 'awaiting_intervention',
      pendingInterventionId: recordId('missing-intervention'),
      directiveIds: [recordId('missing-directive')],
    };
    const stored: FootballWorld = {
      ...world,
      football: { ...world.football, gameSessions: [broken] },
    };
    const problems = gameSessionProblems(stored, RULESET, broken).join('\n');
    expect(problems).toMatch(/pending/i);
    expect(problems).toMatch(/directive/i);
  });
});
