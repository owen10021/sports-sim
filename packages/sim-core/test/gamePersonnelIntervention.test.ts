import { describe, expect, it } from 'vitest';
import {
  createInitialGameSession,
  contingencyGameSessionDirective,
  footballForGameSession,
  legalEmergencyReplacementPlayerIds,
  personnelGameSessionDirective,
  type FootballWorld,
  type GameIntervention,
} from '../src/index';
import { recordId } from '../src/ids';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const pendingEmergency = () => {
  const base = selectionWorld();
  const initial = createInitialGameSession(base, RULESET, E_FIXTURE_1);
  const org = initial.session.homeOrganizationId;
  const rows = base.football.designations
    .filter(
      (d) =>
        d.fixtureId === E_FIXTURE_1 &&
        d.organizationId === org &&
        d.status === 'active' &&
        d.roleKey !== null &&
        d.depthOrder !== null,
    )
    .sort((a, b) => a.depthOrder! - b.depthOrder!);
  const source = rows[0]!;
  const sameRole = rows.filter(
    (d) =>
      d.unitKey === source.unitKey &&
      d.roleKey === source.roleKey &&
      d.playerId !== source.playerId,
  );
  const intervention: GameIntervention = {
    id: recordId('rec-personnel-intervention'),
    sessionId: initial.session.id,
    fixtureId: initial.session.fixtureId,
    sourcePlayId: recordId('rec-personnel-source-play'),
    organizationId: org,
    category: 'emergency_personnel',
    triggerKind: 'emergency_personnel',
    situationFacts: {
      playerId: source.playerId,
      unitKey: source.unitKey!,
      roleKey: source.roleKey!,
      eligibleReplacementPlayerIds: sameRole.map((d) => d.playerId),
    },
    sourceRecordIds: [],
    requiredRights: ['execute'],
    legalActionKeys: ['use_next_eligible', 'shift_existing_contingency'],
    defaultPolicyRef: null,
    status: 'pending',
    resolutionReceiptId: null,
    resolvedActionKey: null,
    directive: null,
    createdAt: base.simDate,
    resolvedAt: null,
  };
  const world: FootballWorld = {
    ...base,
    football: {
      ...base.football,
      gameSessions: [
        {
          ...initial.session,
          status: 'awaiting_intervention',
          pendingInterventionId: intervention.id,
        },
      ],
      gameInterventions: [intervention],
    },
  };
  return {
    world,
    session: world.football.gameSessions[0]!,
    intervention,
    source,
    sameRole,
  };
};

describe('Package G emergency personnel directives', () => {
  it('does not fabricate a replacement when every legal same-role replacement is unavailable', () => {
    const f = pendingEmergency();
    const unavailable = new Set(f.sameRole.map((d) => d.playerId));
    const world: FootballWorld = {
      ...f.world,
      football: {
        ...f.world.football,
        designations: f.world.football.designations.map((d) =>
          unavailable.has(d.playerId)
            ? {
                ...d,
                status: 'inactive' as const,
                unitKey: null,
                roleKey: null,
                depthOrder: null,
              }
            : d,
        ),
      },
    };
    expect(
      legalEmergencyReplacementPlayerIds(world, f.session, f.intervention),
    ).toEqual([]);
  });

  it('rejects inactive, non-rostered, and wrong-role players even when stale intervention facts name them', () => {
    const f = pendingEmergency();
    const wrongRole = f.world.football.designations.find(
      (d) =>
        d.fixtureId === E_FIXTURE_1 &&
        d.organizationId === f.session.homeOrganizationId &&
        d.status === 'active' &&
        (d.unitKey !== f.source.unitKey || d.roleKey !== f.source.roleKey),
    )!;
    const stale: GameIntervention = {
      ...f.intervention,
      situationFacts: {
        ...(f.intervention.situationFacts as object),
        eligibleReplacementPlayerIds: [
          wrongRole.playerId,
          'player-not-rostered',
        ],
      } as never,
    };
    expect(
      legalEmergencyReplacementPlayerIds(f.world, f.session, stale),
    ).not.toContain(wrongRole.playerId);
    expect(
      legalEmergencyReplacementPlayerIds(f.world, f.session, stale),
    ).not.toContain('player-not-rostered');
  });

  it('projects replacement order prospectively without mutating committed designation bytes', () => {
    const f = pendingEmergency();
    if (f.sameRole.length === 0) return;
    const before = JSON.stringify(f.world.football.designations);
    const preferred = f.sameRole[f.sameRole.length - 1]!.playerId;
    const directive = personnelGameSessionDirective(
      f.world,
      f.intervention,
      'use_next_eligible',
      recordId('rec-personnel-directive'),
      preferred,
    );
    expect(directive?.effect.kind).toBe('replacement_role');
    const resolved: GameIntervention = {
      ...f.intervention,
      status: 'resolved',
      resolutionReceiptId: recordId('rec-personnel-receipt'),
      resolvedActionKey: 'use_next_eligible',
      directive,
      resolvedAt: f.world.simDate,
    };
    const session = {
      ...f.session,
      status: 'in_progress' as const,
      pendingInterventionId: null,
      directiveIds: directive ? [directive.id] : [],
    };
    const projected = footballForGameSession(
      {
        ...f.world,
        football: {
          ...f.world.football,
          gameInterventions: [resolved],
          gameSessions: [session],
        },
      },
      session,
    );
    expect(JSON.stringify(f.world.football.designations)).toBe(before);
    expect(
      projected.designations.find((d) => d.playerId === preferred)?.depthOrder,
    ).toBe(1);
  });

  it('applies only a committed contingency and leaves the canonical game plan unchanged', () => {
    const f = pendingEmergency();
    const plan = f.world.football.gamePlans.find(
      (p) =>
        p.fixtureId === E_FIXTURE_1 &&
        p.organizationId === f.session.homeOrganizationId,
    )!;
    const key = plan.personnelPreferenceKeys[0]!;
    const intervention: GameIntervention = {
      ...f.intervention,
      category: 'organizational_directive',
      triggerKind: 'organizational_directive',
      situationFacts: { contingencyKey: key },
      legalActionKeys: ['apply_existing_contingency', 'keep_current_emphasis'],
    };
    const before = JSON.stringify(f.world.football.gamePlans);
    const directive = contingencyGameSessionDirective(
      f.world,
      intervention,
      'apply_existing_contingency',
      recordId('rec-contingency-directive'),
    );
    expect(directive?.effect).toEqual({
      kind: 'contingency_emphasis',
      personnelPreferenceKey: key,
    });
    expect(JSON.stringify(f.world.football.gamePlans)).toBe(before);
    expect(
      contingencyGameSessionDirective(
        f.world,
        {
          ...intervention,
          situationFacts: { contingencyKey: 'uncommitted-personnel' },
        },
        'apply_existing_contingency',
        recordId('rec-illegal-contingency-directive'),
      ),
    ).toBeNull();
  });
});
