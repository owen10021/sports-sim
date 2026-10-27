import { describe, expect, it } from 'vitest';
import {
  WorldKernel,
  commandId,
  entityId,
  fingerprintWorld,
  worldRevision,
  type CommandEnvelope,
} from '../src/index';
import { E_FIXTURE_1 } from './support/packageEHarness';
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
});
