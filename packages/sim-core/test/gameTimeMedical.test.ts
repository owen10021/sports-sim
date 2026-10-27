import { describe, expect, it } from 'vitest';
import {
  assessFootballMedicalEpisodeAtGameTime,
  createInitialGameSession,
  type FootballWorld,
} from '../src/index';
import { recordId } from '../src/ids';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const fixture = (): {
  world: FootballWorld;
  input: Parameters<typeof assessFootballMedicalEpisodeAtGameTime>[2];
} => {
  const base = selectionWorld();
  const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
  const playerId = base.football.designations.find(
    (row) => row.fixtureId === E_FIXTURE_1 && row.status === 'active',
  )!.playerId;
  const episodeId = recordId('rec-game-time-medical');
  const playId = recordId('rec-game-time-play');
  const world: FootballWorld = {
    ...base,
    football: {
      ...base.football,
      gameSessions: [initial.session],
      plays: [
        {
          id: playId,
          gameId: initial.gameId,
          fixtureId: E_FIXTURE_1,
          sequence: 1,
          snap: {} as never,
          result: { kind: 'run', yards: 0 },
          participation: [
            {
              playerId,
              organizationId: initial.session.homeOrganizationId,
              unitKey: 'offense',
              roleKey: 'runner',
              workloadUnits: 1,
              actionExposures: [],
            },
          ],
          penaltyAccepted: false,
          penalty: null,
          medicalEpisodeIds: [episodeId],
          rngDrawStart: base.rng.draws,
          rngDrawCount: 0,
        } as unknown as FootballWorld['football']['plays'][number],
      ],
    },
    medical: {
      ...base.medical,
      episodes: [
        {
          id: episodeId,
          playerId,
          conditionKey: 'game_time_test',
          onsetAt: base.simDate,
          sourceKind: 'football',
          affectedActionKeys: ['burst'],
          initialStructuralSeverityBp: 8000,
          recoveryResponsivenessBp: 7000,
          baselineReinjuryRiskBp: 8000,
          status: 'open',
        },
      ],
    },
  };
  return {
    world,
    input: {
      sessionId: initial.session.id,
      fixtureId: recordId(E_FIXTURE_1),
      playId,
      playerId,
      organizationId: initial.session.homeOrganizationId,
      episodeId,
    },
  };
};

describe('same-day game-time medical assessment', () => {
  it('rejects episodes that are not football-created and mismatched source facts', () => {
    const { world, input } = fixture();
    expect(() =>
      assessFootballMedicalEpisodeAtGameTime(
        {
          ...world,
          medical: {
            ...world.medical,
            episodes: [
              { ...world.medical.episodes[0]!, sourceKind: 'synthetic_test' },
            ],
          },
        },
        RULESET,
        input,
      ),
    ).toThrow(/football/i);
    expect(() =>
      assessFootballMedicalEpisodeAtGameTime(world, RULESET, {
        ...input,
        playId: recordId('rec-wrong-play'),
      }),
    ).toThrow(/play/i);
    expect(() =>
      assessFootballMedicalEpisodeAtGameTime(world, RULESET, {
        ...input,
        fixtureId: recordId('rec-wrong-fixture'),
      }),
    ).toThrow(/fixture/i);
    expect(() =>
      assessFootballMedicalEpisodeAtGameTime(
        {
          ...world,
          medical: {
            ...world.medical,
            episodes: [{ ...world.medical.episodes[0]!, status: 'resolved' }],
          },
        },
        RULESET,
        input,
      ),
    ).toThrow(/closed/i);
    expect(() =>
      assessFootballMedicalEpisodeAtGameTime(
        {
          ...world,
          football: {
            ...world.football,
            gameSessions: [
              { ...world.football.gameSessions[0]!, status: 'finalizing' },
            ],
          },
        },
        RULESET,
        input,
      ),
    ).toThrow(/active session/i);
  });

  it('publishes categorical organization-facing facts without latent severity, responsiveness, or raw rolls', () => {
    const { world, input } = fixture();
    const change = assessFootballMedicalEpisodeAtGameTime(
      world,
      RULESET,
      input,
    );
    const bytes = JSON.stringify(change.organizationFacts);
    expect(bytes).not.toMatch(
      /initialStructuralSeverityBp|recoveryResponsivenessBp|structuralHealingBp|reinjuryRiskBp|roll/i,
    );
    expect(change.nextWorld.rng).toEqual(world.rng);
    expect(change.organizationFacts.recommendation.participation).toBe('out');
  });

  it('never weakens an existing hard clearance or load limit', () => {
    const { world, input } = fixture();
    const hard: FootballWorld = {
      ...world,
      medical: {
        ...world.medical,
        clearances: [
          {
            id: recordId('rec-hard-clearance'),
            episodeId: input.episodeId,
            organizationId: input.organizationId,
            playerId: input.playerId,
            participation: 'out',
            maxLoadUnits: 0,
            sourceProposalId: recordId('rec-source-proposal'),
            committedAt: world.simDate,
            supersedesClearanceId: null,
          },
        ],
      },
    };
    const change = assessFootballMedicalEpisodeAtGameTime(hard, RULESET, input);
    expect(change.organizationFacts.effectiveParticipation).toBe('out');
    expect(change.organizationFacts.effectiveMaxLoadUnits).toBe(0);
  });
});
