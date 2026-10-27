import { describe, expect, it } from 'vitest';
import {
  createInitialGameSession,
  resolveGameSegmentChange,
  type FootballWorld,
} from '../src/index';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const liveWorld = (): FootballWorld => {
  const world = selectionWorld();
  const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
  return {
    ...world,
    nextIds: { ...world.nextIds, record: initial.nextRecord },
    football: {
      ...world.football,
      gameSessions: [initial.session],
    },
  };
};

describe('resolveGameSegmentChange', () => {
  it('resolves exactly one bounded play and advances the stored session deterministically', () => {
    const world = liveWorld();
    const session = world.football.gameSessions[0]!;
    const before = JSON.stringify(world);
    const change = resolveGameSegmentChange(world, RULESET, session.id, {
      kind: 'maxPlays',
      maxPlays: 1,
    });
    const nextSession = change.nextWorld.football.gameSessions.find(
      (row) => row.id === session.id,
    )!;

    expect(JSON.stringify(world)).toBe(before);
    expect(change.plays).toHaveLength(1);
    expect(change.plays[0]!.sequence).toBe(1);
    expect(nextSession.gameState.playsResolved).toBe(1);
    expect(nextSession.segmentCount).toBe(1);
    expect(nextSession.rngDraws).toBe(change.nextWorld.rng.draws);
    expect(change.nextWorld.rng.draws).toBeGreaterThan(world.rng.draws);
  });

  it('returns no partial truth when a later participant ingress prerequisite fails', () => {
    const world = liveWorld();
    const session = world.football.gameSessions[0]!;
    const probe = resolveGameSegmentChange(world, RULESET, session.id, {
      kind: 'maxPlays',
      maxPlays: 1,
    });
    const participantId = probe.plays[0]!.participation[0]!.playerId;
    const broken: FootballWorld = {
      ...world,
      development: {
        ...world.development,
        readiness: world.development.readiness.filter(
          (row) => row.playerId !== participantId,
        ),
      },
    };
    const before = JSON.stringify(broken);

    expect(() =>
      resolveGameSegmentChange(broken, RULESET, session.id, {
        kind: 'maxPlays',
        maxPlays: 1,
      }),
    ).toThrow();
    expect(JSON.stringify(broken)).toBe(before);
    expect(broken.football.plays).toHaveLength(0);
  });

  it('produces identical football truth when two plays are resolved continuously or split', () => {
    const world = liveWorld();
    const session = world.football.gameSessions[0]!;
    const continuous = resolveGameSegmentChange(world, RULESET, session.id, {
      kind: 'maxPlays',
      maxPlays: 2,
    });
    const first = resolveGameSegmentChange(world, RULESET, session.id, {
      kind: 'maxPlays',
      maxPlays: 1,
    });
    const second = resolveGameSegmentChange(
      first.nextWorld,
      RULESET,
      session.id,
      { kind: 'maxPlays', maxPlays: 1 },
    );

    expect(second.nextWorld.football.plays).toEqual(
      continuous.nextWorld.football.plays,
    );
    expect(second.nextWorld.medical).toEqual(continuous.nextWorld.medical);
    expect(second.nextWorld.development).toEqual(
      continuous.nextWorld.development,
    );
    expect(second.nextWorld.rng).toEqual(continuous.nextWorld.rng);
  });
});
