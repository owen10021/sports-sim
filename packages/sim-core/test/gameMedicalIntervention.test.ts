import { describe, expect, it } from 'vitest';
import {
  createInitialGameSession,
  footballForGameSession,
  legalGameInterventionActions,
  medicalGameSessionDirective,
  type FootballWorld,
  type GameIntervention,
} from '../src/index';
import { recordId } from '../src/ids';
import { NF_COACH } from './support/packageEHarness';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const medicalFixture = (severityBp: number, riskBp: number) => {
  const base = selectionWorld();
  const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
  const playerId = base.football.designations.find(
    (row) => row.fixtureId === E_FIXTURE_1 && row.status === 'active',
  )!.playerId;
  const episodeId = recordId('rec-medical-intervention-episode');
  const playId = recordId('rec-medical-intervention-play');
  const interventionId = recordId('rec-medical-intervention');
  const intervention: GameIntervention = {
    id: interventionId,
    sessionId: initial.session.id,
    fixtureId: initial.session.fixtureId,
    sourcePlayId: playId,
    organizationId: initial.session.homeOrganizationId,
    category: 'medical_workload',
    triggerKind: 'medical_workload',
    situationFacts: {
      playerId,
      assessment: 'restrict_workload',
      effectiveMaxLoadUnits: 999,
    },
    sourceRecordIds: [episodeId],
    requiredRights: ['execute'],
    legalActionKeys: [
      'protect_remove',
      'reduce_usage',
      'continue_within_clearance',
    ],
    defaultPolicyRef: null,
    status: 'pending',
    resolutionReceiptId: null,
    resolvedActionKey: null,
    directive: null,
    createdAt: base.simDate,
    resolvedAt: null,
  };
  const coachSchemeGrant = base.authority.grants.find(
    (grant) =>
      grant.personId === NF_COACH &&
      grant.organizationId === initial.session.homeOrganizationId &&
      grant.category === 'scheme',
  )!;
  const world: FootballWorld = {
    ...base,
    authority: {
      ...base.authority,
      grants: [
        ...base.authority.grants,
        {
          ...coachSchemeGrant,
          id: recordId('grant-game-medical-workload-test'),
          category: 'workload_usage',
        },
      ],
    },
    football: {
      ...base.football,
      gameSessions: [
        {
          ...initial.session,
          status: 'awaiting_intervention',
          pendingInterventionId: interventionId,
        },
      ],
      gameInterventions: [intervention],
      plays: [
        {
          id: playId,
          gameId: initial.gameId,
          fixtureId: E_FIXTURE_1,
          sequence: 1,
          participation: [
            {
              playerId,
              organizationId: initial.session.homeOrganizationId,
              unitKey: 'offense',
              roleKey: 'runner',
              workloadUnits: 4,
              actionExposures: [],
            },
          ],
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
          conditionKey: 'live_game_test',
          onsetAt: base.simDate,
          sourceKind: 'football',
          affectedActionKeys: ['burst'],
          initialStructuralSeverityBp: severityBp,
          recoveryResponsivenessBp: 7000,
          baselineReinjuryRiskBp: riskBp,
          status: 'open',
        },
      ],
    },
  };
  return { world, intervention, playerId };
};

describe('medical live-game intervention legality', () => {
  it('re-derives hard removal from current medical facts instead of trusting stored action evidence', () => {
    const { world, intervention } = medicalFixture(8000, 8000);
    expect(
      legalGameInterventionActions(world, RULESET, intervention, NF_COACH),
    ).toEqual(['protect_remove', 'acknowledge_removal']);
  });

  it('never exposes continue above a hard out clearance', () => {
    const { world, intervention, playerId } = medicalFixture(4500, 4500);
    const hard: FootballWorld = {
      ...world,
      medical: {
        ...world.medical,
        clearances: [
          {
            id: recordId('rec-medical-intervention-clearance'),
            episodeId: intervention.sourceRecordIds[0]!,
            organizationId: intervention.organizationId,
            playerId,
            participation: 'out',
            maxLoadUnits: 0,
            sourceProposalId: recordId('rec-medical-intervention-proposal'),
            committedAt: world.simDate,
            supersedesClearanceId: null,
          },
        ],
      },
    };
    expect(
      legalGameInterventionActions(hard, RULESET, intervention, NF_COACH),
    ).not.toContain('continue_within_clearance');
  });

  it('keeps pre-intervention football bytes equal while legal choices diverge only prospectively', () => {
    const { world, intervention, playerId } = medicalFixture(4500, 4500);
    const beforePlays = JSON.stringify(world.football.plays);
    const removeDirective = medicalGameSessionDirective(
      world,
      RULESET,
      intervention,
      NF_COACH,
      'protect_remove',
      recordId('rec-medical-remove-directive'),
    )!;
    const continueDirective = medicalGameSessionDirective(
      world,
      RULESET,
      intervention,
      NF_COACH,
      'continue_within_clearance',
      recordId('rec-medical-continue-directive'),
    )!;
    const resolvedWorld = (
      directive: NonNullable<GameIntervention['directive']>,
    ): FootballWorld => ({
      ...world,
      football: {
        ...world.football,
        gameInterventions: [
          {
            ...intervention,
            status: 'resolved',
            resolutionReceiptId: recordId(`receipt-${directive.id}`),
            resolvedActionKey:
              directive.effect.kind === 'remove_player'
                ? 'protect_remove'
                : 'continue_within_clearance',
            directive,
            resolvedAt: world.simDate,
          },
        ],
        gameSessions: world.football.gameSessions.map((session) => ({
          ...session,
          status: 'in_progress' as const,
          pendingInterventionId: null,
          directiveIds: [directive.id],
        })),
      },
    });
    const removeWorld = resolvedWorld(removeDirective);
    const continueWorld = resolvedWorld(continueDirective);
    expect(JSON.stringify(removeWorld.football.plays)).toBe(beforePlays);
    expect(JSON.stringify(continueWorld.football.plays)).toBe(beforePlays);
    const removeFootball = footballForGameSession(
      removeWorld,
      removeWorld.football.gameSessions[0]!,
    );
    const continueFootball = footballForGameSession(
      continueWorld,
      continueWorld.football.gameSessions[0]!,
    );
    expect(
      removeFootball.designations.some((row) => row.playerId === playerId),
    ).toBe(false);
    expect(
      continueFootball.designations.some((row) => row.playerId === playerId),
    ).toBe(true);
  });

  it('does not collapse preference, recommendation, clearance or actual usage into the directive', () => {
    const { world, intervention, playerId } = medicalFixture(4500, 4500);
    const separated: FootballWorld = {
      ...world,
      medical: {
        ...world.medical,
        preferences: [
          {
            id: recordId('rec-live-preference'),
            playerId,
            episodeId: intervention.sourceRecordIds[0]!,
            preference: 'prefer_limit',
            sourceClaimIds: [],
            recordedAt: world.simDate,
          },
        ],
        recommendations: [
          {
            id: recordId('rec-live-recommendation'),
            episodeId: intervention.sourceRecordIds[0]!,
            medicalPersonId: NF_COACH,
            participation: 'limited',
            maxLoadUnits: 20,
            basisClaimIds: [],
            basisBeliefIds: [],
            issuedAt: world.simDate,
          },
        ],
        clearances: [
          {
            id: recordId('rec-live-clearance'),
            episodeId: intervention.sourceRecordIds[0]!,
            organizationId: intervention.organizationId,
            playerId,
            participation: 'limited',
            maxLoadUnits: 30,
            sourceProposalId: recordId('rec-live-clearance-proposal'),
            committedAt: world.simDate,
            supersedesClearanceId: null,
          },
        ],
      },
    };
    const medicalBefore = JSON.stringify(separated.medical);
    const usageBefore = JSON.stringify(
      separated.football.gameSessions[0]!.gameState.workloadByPlayer,
    );
    const directive = medicalGameSessionDirective(
      separated,
      RULESET,
      intervention,
      NF_COACH,
      'reduce_usage',
      recordId('rec-separated-medical-directive'),
    );
    expect(directive?.effect.kind).toBe('workload_cap');
    expect(JSON.stringify(separated.medical)).toBe(medicalBefore);
    expect(
      JSON.stringify(
        separated.football.gameSessions[0]!.gameState.workloadByPlayer,
      ),
    ).toBe(usageBefore);
    expect(separated.medical.preferences[0]!.preference).toBe('prefer_limit');
    expect(separated.medical.recommendations[0]!.maxLoadUnits).toBe(20);
    expect(separated.medical.clearances[0]!.maxLoadUnits).toBe(30);
    expect(JSON.stringify(directive)).not.toContain('riskBp');
    expect(JSON.stringify(directive)).not.toContain('recommendation');
    expect(JSON.stringify(directive)).not.toContain('preference');
  });
});
