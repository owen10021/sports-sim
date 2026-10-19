import { describe, expect, it } from 'vitest';
import {
  PackageFViewError,
  SYNTHETIC_PACKAGE_D_RULESET,
  buildPackageFRosterView,
  canonicalString,
  currentRosterMembership,
  fingerprintWorld,
  type FootballWorld,
} from '../src/index';
import { NF, SP } from './support/packageDHarness';
import {
  GM_VIEWER,
  OTHER_OWN_PLAYER,
  OWN_PLAYER,
  RIVAL_PLAYER,
  formTierBelief,
  medicalFixture,
  recordPlayerObservation,
} from './support/packageFPlayerHarness';

const D = SYNTHETIC_PACKAGE_D_RULESET;
const rosterOf = (world: FootballWorld, viewer = GM_VIEWER) =>
  buildPackageFRosterView(world, viewer, D);

const allKeys = (value: unknown, out = new Set<string>()): Set<string> => {
  if (Array.isArray(value)) {
    for (const item of value) allKeys(item, out);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      out.add(key);
      allKeys(item, out);
    }
  }
  return out;
};

describe('Package F roster view', () => {
  it('lists exactly the club’s rostered players in a stable order, with names', () => {
    const { world } = medicalFixture();
    const view = rosterOf(world);
    const expected = world.roster.players
      .filter(
        (p) =>
          currentRosterMembership(world.roster, p.personId, world.simDate)
            ?.organizationId === NF.org,
      )
      .map((p) => p.personId)
      .sort();
    expect(view.rows.map((r) => r.playerId).sort()).toEqual(expected);
    expect(view.rows.some((r) => r.playerId === RIVAL_PLAYER)).toBe(false);
    for (const row of view.rows) {
      expect(row.name).toBe(
        world.entities.find((e) => e.id === row.playerId)!.name,
      );
    }
    const order = ['active', 'reserve', 'practice_squad'];
    const rank = view.rows.map((r) => order.indexOf(r.rosterStatus));
    expect([...rank].sort((a, b) => a - b)).toEqual(rank);
    expect(canonicalString(rosterOf(world))).toBe(canonicalString(view));
  });

  it('carries each row’s public facts and the club’s own availability, never hidden truth', () => {
    const { world } = medicalFixture();
    const row = rosterOf(world).rows.find((r) => r.playerId === OWN_PLAYER)!;
    expect(row.availability).toBe('out');
    expect(row.contract?.finalSeason).toBeGreaterThanOrEqual(2027);
    expect(row.ageYears).toBeGreaterThan(18);
    const hiddenRow = rosterOf(world).rows.find(
      (r) => r.playerId === OTHER_OWN_PLAYER,
    )!;
    expect(hiddenRow.availability).toBe('no_known_concern');
  });

  it('is byte-equivalent when only hidden truth changes', () => {
    const { world: base, hiddenEpisodeId } = medicalFixture();
    const altered: FootballWorld = {
      ...base,
      rng: {
        ...base.rng,
        s0: 1,
        s1: 2,
        s2: 3,
        s3: 4,
        draws: base.rng.draws + 99,
      },
      roster: {
        ...base.roster,
        players: base.roster.players.map((p) => ({
          ...p,
          capabilities: p.capabilities.map((c) => ({ ...c, valueBp: 1 })),
        })),
      },
      medical: {
        ...base.medical,
        episodes: base.medical.episodes.map((e) =>
          e.id === hiddenEpisodeId
            ? { ...e, initialStructuralSeverityBp: 1 }
            : e,
        ),
        progress: base.medical.progress.map((p) => ({
          ...p,
          structuralHealingBp: 9999,
          reinjuryRiskBp: 1,
        })),
      },
    };
    expect(canonicalString(rosterOf(base))).toBe(
      canonicalString(rosterOf(altered)),
    );
    const bad = [...allKeys(rosterOf(base))].filter((k) =>
      /capabilit|malleab|familiarity|structuralHealing|reinjuryRisk|severityBp|rng|trace|ovr|overall|potential|destiny/i.test(
        k,
      ),
    );
    expect(bad).toEqual([]);
  });

  it('surfaces conflicting staff views on the row without averaging them', () => {
    const { runner } = medicalFixture();
    const claim = recordPlayerObservation(
      runner,
      NF.scout,
      OTHER_OWN_PLAYER,
      'fam-a',
    );
    formTierBelief(runner, NF.gm, OTHER_OWN_PLAYER, 'priority', claim);
    formTierBelief(runner, NF.scout, OTHER_OWN_PLAYER, 'avoid', claim);
    const row = rosterOf(runner.kernel.world).rows.find(
      (r) => r.playerId === OTHER_OWN_PLAYER,
    )!;
    expect(row.staffViews).toMatchObject({
      currentCount: 2,
      authorCount: 2,
      conflictingTopicCount: 1,
    });
    expect(row.attention).toContain('conflicting_staff_views');
    expect(canonicalString(row)).not.toMatch(/average|consensus|composite/i);
  });

  it('reports roster capacity and the authority-gated actions', () => {
    const { world } = medicalFixture();
    const view = rosterOf(world);
    expect(view.capacity).not.toBeNull();
    expect(view.capacity!.active.count).toBeGreaterThan(0);
    expect(view.actions.map((a) => a.id)).toEqual(
      expect.arrayContaining(['propose_roster_change']),
    );
    for (const action of view.actions)
      expect(action.enabled).toBe(action.disabledReason === null);
  });

  it('is pure and fails closed for a viewer with no role', () => {
    const { world } = medicalFixture();
    const before = fingerprintWorld(world);
    const json = JSON.stringify(world);
    rosterOf(world);
    expect(fingerprintWorld(world)).toBe(before);
    expect(JSON.stringify(world)).toBe(json);
    expect(() =>
      rosterOf(world, { organizationId: NF.org, actorPersonId: SP.gm }),
    ).toThrow(PackageFViewError);
  });
});
