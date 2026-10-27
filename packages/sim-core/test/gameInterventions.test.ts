import { describe, expect, it } from 'vitest';
import {
  createInitialGameSession,
  detectGameIntervention,
  materiallyChangedFromPriorIntervention,
  type FootballWorld,
} from '../src/index';
import { recordId } from '../src/ids';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const live = (): {
  world: FootballWorld;
  session: FootballWorld['football']['gameSessions'][number];
} => {
  const base = selectionWorld();
  const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
  const world: FootballWorld = {
    ...base,
    nextIds: { ...base.nextIds, record: initial.nextRecord },
    football: { ...base.football, gameSessions: [initial.session] },
  };
  return { world, session: initial.session };
};

describe('live-game intervention detection', () => {
  it('detects medical/workload and emergency-personnel triggers but ignores normal boundaries', () => {
    const { world, session } = live();
    const playerId = world.football.designations.find(
      (d) => d.status === 'active',
    )!.playerId;
    const medical = detectGameIntervention(world, RULESET, session, {
      kind: 'medical_workload',
      organizationId: session.homeOrganizationId,
      playerId,
      sourcePlayId: recordId('rec-play-trigger'),
      sourceEpisodeId: recordId('rec-episode-trigger'),
      assessment: 'restrict_workload',
      effectiveMaxLoadUnits: 20,
    });
    expect(medical?.category).toBe('medical_workload');
    expect(medical?.legalActionKeys.length).toBeGreaterThanOrEqual(2);

    const personnel = detectGameIntervention(world, RULESET, session, {
      kind: 'emergency_personnel',
      organizationId: session.homeOrganizationId,
      playerId,
      sourcePlayId: recordId('rec-play-trigger'),
      unitKey: 'offense',
      roleKey: 'quarterback',
      eligibleReplacementPlayerIds: [playerId],
    });
    expect(personnel?.category).toBe('emergency_personnel');
    expect(
      detectGameIntervention(world, RULESET, session, {
        kind: 'normal_boundary',
      }),
    ).toBeNull();
  });

  it('does not reopen an unchanged intervention and exposes no private optimum or latent medical truth', () => {
    const { world, session } = live();
    const playerId = world.football.designations.find(
      (d) => d.status === 'active',
    )!.playerId;
    const draft = detectGameIntervention(world, RULESET, session, {
      kind: 'medical_workload',
      organizationId: session.homeOrganizationId,
      playerId,
      sourcePlayId: recordId('rec-play-trigger'),
      sourceEpisodeId: recordId('rec-episode-trigger'),
      assessment: 'restrict_workload',
      effectiveMaxLoadUnits: 20,
    })!;
    const prior = {
      ...draft,
      id: recordId('rec-prior-intervention'),
      status: 'resolved' as const,
      resolutionReceiptId: recordId('rec-receipt'),
      resolvedActionKey: draft.legalActionKeys[0]!,
      directive: null,
      resolvedAt: world.simDate,
    };
    expect(materiallyChangedFromPriorIntervention(prior, draft)).toBe(false);
    expect(JSON.stringify(draft)).not.toMatch(
      /optimum|winProbability|healing|severity|reinjury|rng|roll/i,
    );
    expect(draft.sourceRecordIds).toContain(recordId('rec-episode-trigger'));
  });
});
