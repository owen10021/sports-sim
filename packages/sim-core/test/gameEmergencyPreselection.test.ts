import { describe, expect, it } from 'vitest';
import {
  createInitialGameSession,
  deriveEmergencyPersonnelTrigger,
  footballForGameSession,
} from '../src/index';
import { recordId } from '../src/ids';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

describe('Package G pre-selection emergency personnel boundary', () => {
  it('derives a same-role emergency only when medical availability removes a required designation', () => {
    const world = selectionWorld();
    const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const projected = footballForGameSession(world, initial.session);
    const source = projected.designations.find((row) => {
      if (
        row.fixtureId !== E_FIXTURE_1 ||
        row.organizationId !== initial.session.homeOrganizationId ||
        row.status !== 'active' ||
        row.unitKey === null ||
        row.roleKey === null
      )
        return false;
      return projected.designations.some(
        (other) =>
          other.fixtureId === row.fixtureId &&
          other.organizationId === row.organizationId &&
          other.status === 'active' &&
          other.playerId !== row.playerId &&
          other.unitKey === row.unitKey &&
          other.roleKey === row.roleKey,
      );
    })!;
    expect(source).toBeDefined();
    const available = {
      ...projected,
      designations: projected.designations.filter(
        (row) => row.playerId !== source.playerId,
      ),
    };

    const trigger = deriveEmergencyPersonnelTrigger(
      projected,
      available,
      RULESET,
      initial.session,
      recordId('rec-preselection-source-play'),
    );

    expect(trigger).not.toBeNull();
    expect(trigger?.kind).toBe('emergency_personnel');
    expect(trigger?.playerId).toBe(source.playerId);
    expect(trigger?.eligibleReplacementPlayerIds.length).toBeGreaterThan(0);
  });

  it('fails closed instead of inventing a replacement when the same-role bench is exhausted', () => {
    const world = selectionWorld();
    const initial = createInitialGameSession(world, RULESET, E_FIXTURE_1);
    const projected = footballForGameSession(world, initial.session);
    const grouped = projected.designations.filter(
      (row) =>
        row.fixtureId === E_FIXTURE_1 &&
        row.organizationId === initial.session.homeOrganizationId &&
        row.status === 'active' &&
        row.unitKey !== null &&
        row.roleKey !== null,
    );
    const source = grouped.find((row) =>
      grouped.some(
        (other) =>
          other.playerId !== row.playerId &&
          other.unitKey === row.unitKey &&
          other.roleKey === row.roleKey,
      ),
    )!;
    const available = {
      ...projected,
      designations: projected.designations.filter(
        (row) =>
          !(
            row.fixtureId === source.fixtureId &&
            row.organizationId === source.organizationId &&
            row.unitKey === source.unitKey &&
            row.roleKey === source.roleKey
          ),
      ),
    };

    expect(
      deriveEmergencyPersonnelTrigger(
        projected,
        available,
        RULESET,
        initial.session,
        recordId('rec-preselection-source-play'),
      ),
    ).toBeNull();
  });
});
