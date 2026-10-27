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

describe('live-game intervention rarity', () => {
  it('suppresses repeated unchanged conditions but permits a material workload change', () => {
    const base = selectionWorld();
    const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
    const world: FootballWorld = {
      ...base,
      football: { ...base.football, gameSessions: [initial.session] },
    };
    const playerId = base.football.designations.find(
      (d) => d.status === 'active',
    )!.playerId;
    const trigger = {
      kind: 'medical_workload' as const,
      organizationId: initial.session.homeOrganizationId,
      playerId,
      sourcePlayId: recordId('rec-first-play'),
      sourceEpisodeId: recordId('rec-same-episode'),
      assessment: 'restrict_workload' as const,
      effectiveMaxLoadUnits: 20,
    };
    const first = detectGameIntervention(
      world,
      RULESET,
      initial.session,
      trigger,
    )!;
    const prior = {
      ...first,
      id: recordId('rec-prior'),
      status: 'resolved' as const,
      resolutionReceiptId: recordId('rec-receipt'),
      resolvedActionKey: 'reduce_usage',
      directive: null,
      resolvedAt: world.simDate,
    };
    const repeated = detectGameIntervention(world, RULESET, initial.session, {
      ...trigger,
      sourcePlayId: recordId('rec-later-play'),
    })!;
    const changed = detectGameIntervention(world, RULESET, initial.session, {
      ...trigger,
      sourcePlayId: recordId('rec-later-play'),
      effectiveMaxLoadUnits: 8,
    })!;

    expect(materiallyChangedFromPriorIntervention(prior, repeated)).toBe(false);
    expect(materiallyChangedFromPriorIntervention(prior, changed)).toBe(true);
  });
});
