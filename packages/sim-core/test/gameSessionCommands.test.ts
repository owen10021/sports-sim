import { describe, expect, it } from 'vitest';
import {
  WorldKernel,
  commandId,
  entityId,
  fingerprintWorld,
  createInitialGameSession,
  recordId,
  worldRevision,
  type CommandEnvelope,
  type GameIntervention,
} from '../src/index';
import { NF } from './support/orgHarness';
import { E_FIXTURE_1, NF_COACH } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const envelope = (
  id: string,
  revision: number,
  command: Record<string, unknown>,
  kind: 'test_harness' | 'cpu_org' = 'test_harness',
): CommandEnvelope => ({
  commandId: commandId(id),
  expectedRevision: worldRevision(revision),
  actor: { kind, id: entityId(kind) },
  command: command as unknown as CommandEnvelope['command'],
});

const state = (kernel: WorldKernel) => ({
  fingerprint: fingerprintWorld(kernel.world),
  rng: kernel.world.rng,
  head: kernel.chainHead,
  events: kernel.events.length,
  known: [...kernel.knownCommandIds],
});

describe('authoritative live game commands', () => {
  it('starts a due game through WorldKernel without consuming gameplay RNG', () => {
    const world = selectionWorld();
    const kernel = WorldKernel.fromGenesis(world, RULESET);
    const beforeDraws = kernel.world.rng.draws;
    const result = kernel.execute(
      envelope('start-game', 0, {
        type: 'StartGameSession',
        fixtureId: E_FIXTURE_1,
      }),
    );
    expect(result.ok).toBe(true);
    expect(kernel.world.revision).toBe(worldRevision(1));
    expect(kernel.world.rng.draws).toBe(beforeDraws);
    expect(kernel.world.football.gameSessions).toHaveLength(1);
    expect(kernel.world.football.gameSessions[0]!.fixtureId).toBe(E_FIXTURE_1);
    expect(result.ok && result.events.map((event) => event.type)).toContain(
      'GameSessionStarted',
    );
  });

  it('rejects duplicate start, unauthorized progression, and stale revision without side effects', () => {
    const kernel = WorldKernel.fromGenesis(selectionWorld(), RULESET);
    expect(
      kernel.execute(
        envelope('start-game', 0, {
          type: 'StartGameSession',
          fixtureId: E_FIXTURE_1,
        }),
      ).ok,
    ).toBe(true);

    for (const command of [
      envelope('duplicate-start', 1, {
        type: 'StartGameSession',
        fixtureId: E_FIXTURE_1,
      }),
      envelope(
        'cpu-advance',
        1,
        {
          type: 'AdvanceGameSession',
          sessionId: kernel.world.football.gameSessions[0]!.id,
        },
        'cpu_org',
      ),
      envelope('stale-advance', 0, {
        type: 'AdvanceGameSession',
        sessionId: kernel.world.football.gameSessions[0]!.id,
      }),
    ]) {
      const before = state(kernel);
      expect(kernel.execute(command).ok).toBe(false);
      expect(state(kernel)).toEqual(before);
    }
  });

  it('advances one authoritative segment and rejects duplicate command ids atomically', () => {
    const kernel = WorldKernel.fromGenesis(selectionWorld(), RULESET);
    expect(
      kernel.execute(
        envelope('start-game', 0, {
          type: 'StartGameSession',
          fixtureId: E_FIXTURE_1,
        }),
      ).ok,
    ).toBe(true);
    const sessionId = kernel.world.football.gameSessions[0]!.id;
    const advance = envelope('advance-game', 1, {
      type: 'AdvanceGameSession',
      sessionId,
    });
    expect(kernel.execute(advance).ok).toBe(true);
    expect(kernel.world.football.gameSessions[0]!.segmentCount).toBe(1);
    expect(kernel.world.football.plays.length).toBeGreaterThan(0);
    const before = state(kernel);
    expect(
      kernel.execute({ ...advance, expectedRevision: worldRevision(2) }).ok,
    ).toBe(false);
    expect(state(kernel)).toEqual(before);
  });

  it('revalidates intervention authority and rejects stale or repeated resolution atomically', () => {
    const base = selectionWorld();
    const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
    const interventionId = recordId('intervention-command-test');
    const intervention: GameIntervention = {
      id: interventionId,
      sessionId: initial.session.id,
      fixtureId: initial.session.fixtureId,
      sourcePlayId: null,
      organizationId: NF.org,
      category: 'organizational_directive',
      triggerKind: 'organizational_directive',
      situationFacts: { contingencyKey: 'protect_lead' },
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
    const world = {
      ...base,
      nextIds: { ...base.nextIds, record: initial.nextRecord },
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
    const kernel = WorldKernel.fromGenesis(world, RULESET);

    const unauthorized = envelope('resolve-gm', 0, {
      type: 'ResolveGameIntervention',
      interventionId,
      expectedInterventionRevision: 0,
      actingPersonId: NF.gm,
      action: 'keep_current_emphasis',
    });
    const beforeUnauthorized = state(kernel);
    expect(kernel.execute(unauthorized).ok).toBe(false);
    expect(state(kernel)).toEqual(beforeUnauthorized);

    const stale = envelope('resolve-stale-intervention', 0, {
      type: 'ResolveGameIntervention',
      interventionId,
      expectedInterventionRevision: 1,
      actingPersonId: NF_COACH,
      action: 'keep_current_emphasis',
    });
    const beforeStale = state(kernel);
    expect(kernel.execute(stale).ok).toBe(false);
    expect(state(kernel)).toEqual(beforeStale);

    const resolve = envelope('resolve-intervention', 0, {
      type: 'ResolveGameIntervention',
      interventionId,
      expectedInterventionRevision: 0,
      actingPersonId: NF_COACH,
      action: 'keep_current_emphasis',
    });
    expect(kernel.execute(resolve).ok).toBe(true);
    const resolved = kernel.world.football.gameInterventions[0]!;
    expect(resolved.status).toBe('resolved');
    expect(resolved.resolvedActionKey).toBe('keep_current_emphasis');
    expect(resolved.resolutionReceiptId).not.toBeNull();
    expect(kernel.world.football.gameSessions[0]!.status).toBe('in_progress');
    expect(
      kernel.world.football.gameSessions[0]!.pendingInterventionId,
    ).toBeNull();

    const beforeRepeat = state(kernel);
    expect(
      kernel.execute({
        ...resolve,
        commandId: commandId('resolve-again'),
        expectedRevision: worldRevision(1),
      }).ok,
    ).toBe(false);
    expect(state(kernel)).toEqual(beforeRepeat);
  });
});
