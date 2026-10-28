import { describe, expect, it } from 'vitest';
import {
  createInitialGameSession,
  legalGameInterventionActions,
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
          id: 'grant-game-medical-workload-test',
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
});
