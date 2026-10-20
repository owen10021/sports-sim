import { describe, expect, it } from 'vitest';
import {
  buildAcquisitionDecisionView,
  fingerprintWorld,
  type FootballWorld,
} from '../src/index';
import { buildRosterCutdownDecisionInput } from '../src/rosterCalendar';
import { NF, newPackageCKernel, rulesOf } from './support/packageCHarness';

const viewFor = (world: FootballWorld) => {
  const result = buildAcquisitionDecisionView(
    world,
    NF.org as never,
    NF.gm as never,
    rulesOf(newPackageCKernel()),
  );
  if (!result.ok) throw new Error(result.reason);
  return result.view;
};

describe('preseason cutdown information symmetry', () => {
  it('cannot change when latent player capabilities are changed behind the organization view', () => {
    const original = newPackageCKernel().world;
    const mutated = structuredClone(original) as FootballWorld;
    const replacement = mutated.roster.players.map((player) => ({
      ...player,
      capabilities: player.capabilities.map((capability) => ({
        ...capability,
        valueBp: capability.valueBp === 0 ? 10000 : 0,
      })),
    }));
    const hiddenChanged = {
      ...mutated,
      roster: { ...mutated.roster, players: replacement },
    } as FootballWorld;

    expect(fingerprintWorld(hiddenChanged)).not.toBe(
      fingerprintWorld(original),
    );
    expect(buildRosterCutdownDecisionInput(viewFor(hiddenChanged))).toEqual(
      buildRosterCutdownDecisionInput(viewFor(original)),
    );
  });

  it('returns the same deterministic decision shape regardless of who will execute the legal roster action', () => {
    const world = newPackageCKernel().world;
    const before = fingerprintWorld(world);
    const inputA = buildRosterCutdownDecisionInput(viewFor(world));
    const inputB = buildRosterCutdownDecisionInput(viewFor(world));

    expect(inputA).toEqual(inputB);
    expect(
      inputA.candidates.every(
        (candidate) =>
          Object.keys(candidate).sort().join(',') ===
          'birthDate,holderOrganizationId,playerId,primaryRole,rosterStatus',
      ),
    ).toBe(true);
    expect(fingerprintWorld(world)).toBe(before);
  });
});
