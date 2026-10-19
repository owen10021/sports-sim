import { describe, expect, it } from 'vitest';
import {
  PackageFViewError,
  SYNTHETIC_PACKAGE_D_RULESET,
  SYNTHETIC_PACKAGE_E_RULESET,
  buildPackageFPlayerProfile,
  canonicalString,
  comparePackageFPlayers,
  entityId,
  fingerprintWorld,
  recordId,
  resolveScheduledGameChange,
  type FootballWorld,
  type PackageFPlayerProfile,
  type PackageFViewer,
} from '../src/index';
import { NF, SP } from './support/packageDHarness';
import { E_FIXTURE_1 } from './support/packageEHarness';
import { selectionWorld } from './support/footballSelectionHarness';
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
const profileOf = (
  world: FootballWorld,
  playerId: string,
  viewer: PackageFViewer = GM_VIEWER,
  ruleset = D,
  entry:
    | 'roster'
    | 'trade'
    | 'free_agency'
    | 'draft'
    | 'game'
    | 'history' = 'roster',
): PackageFPlayerProfile =>
  buildPackageFPlayerProfile(
    world,
    viewer,
    entityId(playerId),
    { entry },
    ruleset,
  );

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

const FORBIDDEN_KEY =
  /capabilit|malleab|familiarity|structuralHealing|reinjuryRisk|severityBp|rng|trace|ovr|overall|potential|xp$|destiny|functionalReadiness|fatigue|conditioning|valueBp|trajectory/i;

describe('Package F player profile: knowledge boundary', () => {
  it('is byte-equivalent when only hidden capability, development, readiness, medical-truth and RNG state change', () => {
    const {
      world: base,
      hiddenEpisodeId,
      reportedEpisodeId,
    } = medicalFixture();
    const altered: FootballWorld = {
      ...base,
      rng: {
        ...base.rng,
        s0: 1,
        s1: 2,
        s2: 3,
        s3: 4,
        draws: base.rng.draws + 999,
      },
      roster: {
        ...base.roster,
        players: base.roster.players.map((player) => ({
          ...player,
          capabilities: player.capabilities.map((c, i) => ({
            ...c,
            valueBp: i % 2 === 0 ? 1 : 9999,
          })),
        })),
      },
      development: {
        ...base.development,
        playerProfiles: base.development.playerProfiles.map((p) => ({
          ...p,
          adaptabilityBp: 1,
          processingBp: 9999,
          recoveryBp: 1,
          durabilityBp: 9999,
          capabilityResponses: p.capabilityResponses.map((c, i) => ({
            ...c,
            malleabilityBp: i % 2 === 0 ? 9999 : 1,
          })),
        })),
        roleKnowledge: base.development.roleKnowledge.map((k) => ({
          ...k,
          familiarityBp: 9999,
        })),
      },
      medical: {
        ...base.medical,
        episodes: base.medical.episodes.map((e) =>
          e.id === hiddenEpisodeId || e.id === reportedEpisodeId
            ? {
                ...e,
                initialStructuralSeverityBp: 1,
                recoveryResponsivenessBp: 1,
                baselineReinjuryRiskBp: 1,
              }
            : e,
        ),
        progress: base.medical.progress.map((p) => ({
          ...p,
          structuralHealingBp: 9999,
          reinjuryRiskBp: 1,
          limitations: p.limitations.map((l) => ({ ...l, severityBp: 1 })),
        })),
      },
    };
    for (const playerId of [OWN_PLAYER, OTHER_OWN_PLAYER, RIVAL_PLAYER]) {
      const a = profileOf(base, playerId);
      const b = profileOf(altered, playerId);
      expect(canonicalString(a)).toBe(canonicalString(b));
    }
  });

  it('exposes no universal rating, potential, XP or hidden-truth key anywhere', () => {
    const { world } = medicalFixture();
    for (const playerId of [OWN_PLAYER, OTHER_OWN_PLAYER, RIVAL_PLAYER]) {
      const profile = profileOf(world, playerId);
      const bad = [...allKeys(profile)].filter((k) => FORBIDDEN_KEY.test(k));
      expect(bad).toEqual([]);
      expect(canonicalString(profile)).not.toMatch(
        /capabilit|malleab|familiarityBp|structuralHealing|reinjuryRisk|severityBp|rngDraw|traceHash/i,
      );
    }
  });

  it('never reveals a medical episode the club has no report, recommendation or clearance for', () => {
    const { world, hiddenEpisodeId } = medicalFixture();
    const hidden = profileOf(world, OTHER_OWN_PLAYER);
    expect(hidden.health?.episodes).toEqual([]);
    expect(canonicalString(hidden)).not.toContain(hiddenEpisodeId);
    expect(canonicalString(hidden)).not.toContain('synthetic_ankle');
    expect(hidden.snapshot.availability).toBe('no_known_concern');
  });

  it('cannot contain another club’s private claim, belief or medical report', () => {
    const { runner, world: base } = medicalFixture();
    const rivalClaim = {
      id: recordId('rival-claim-1'),
      subject: { kind: 'entity' as const, id: entityId(OWN_PLAYER) },
      propositionType: 'prospect_observation',
      proposition: {
        dimension: 'burst',
        signal: 'negative',
        mark: 'RIVAL_PRIVATE',
      },
      sourcePersonId: SP.scout,
      sourceFamilyId: 'rival-family',
      observedAt: base.simDate,
      acquiredAt: base.simDate,
      visibility: 'organization' as const,
      holderOrganizationIds: [SP.org],
      confidence: 'high' as const,
      possibleBias: null,
      corroboratesClaimIds: [],
      contradictsClaimIds: [],
      sharedFromClaimId: null,
    };
    const rivalBelief = {
      id: recordId('rival-belief-1'),
      organizationId: SP.org,
      authorPersonId: SP.scout,
      subject: { kind: 'entity' as const, id: entityId(OWN_PLAYER) },
      assessmentType: 'acquisition_tier',
      assessment: { tier: 'priority', mark: 'RIVAL_BELIEF_PRIVATE' },
      confidence: 'high' as const,
      evidenceClaimIds: [rivalClaim.id],
      formedAt: base.simDate,
      supersedesBeliefId: null,
    };
    const world: FootballWorld = {
      ...runner.kernel.world,
      information: {
        claims: [...runner.kernel.world.information.claims, rivalClaim],
        beliefs: [...runner.kernel.world.information.beliefs, rivalBelief],
      },
    };
    const text = canonicalString(profileOf(world, OWN_PLAYER));
    expect(text).not.toContain('RIVAL_PRIVATE');
    expect(text).not.toContain('RIVAL_BELIEF_PRIVATE');
    expect(text).not.toContain('rival-belief-1');
    expect(text).not.toContain(SP.scout);
  });
});

describe('Package F player profile: staff views stay separate', () => {
  it('keeps two staff beliefs separate, attributed and un-averaged', () => {
    const { runner } = medicalFixture();
    const claim = recordPlayerObservation(
      runner,
      NF.scout,
      OTHER_OWN_PLAYER,
      'fam-a',
    );
    const gmBelief = formTierBelief(
      runner,
      NF.gm,
      OTHER_OWN_PLAYER,
      'priority',
      claim,
    );
    const scoutBelief = formTierBelief(
      runner,
      NF.scout,
      OTHER_OWN_PLAYER,
      'avoid',
      claim,
    );
    const profile = profileOf(runner.kernel.world, OTHER_OWN_PLAYER);
    const rows = profile.assessments.rows.filter(
      (row) => row.status === 'current',
    );
    expect(rows.map((r) => r.beliefId).sort()).toEqual(
      [gmBelief.id, scoutBelief.id].sort(),
    );
    const byAuthor = new Map(rows.map((r) => [r.authorPersonId, r]));
    expect(byAuthor.get(NF.gm)?.content).toEqual({
      kind: 'acquisition_tier',
      tier: 'priority',
    });
    expect(byAuthor.get(NF.scout)?.content).toEqual({
      kind: 'acquisition_tier',
      tier: 'avoid',
    });
    expect(byAuthor.get(NF.gm)?.authorName).toEqual(expect.any(String));
    expect(byAuthor.get(NF.gm)?.confidence).toBe('medium');
    expect(profile.assessments.disagreements).toEqual([
      {
        topicKey: 'acquisition_tier',
        beliefIds: [gmBelief.id, scoutBelief.id].sort(),
      },
    ]);
    expect(profile.snapshot.staffViews).toMatchObject({
      currentCount: 2,
      authorCount: 2,
      conflictingTopicCount: 1,
    });
    expect(profile.snapshot.attention).toContain('conflicting_staff_views');
    // No blended number exists anywhere in the assessments section.
    expect(canonicalString(profile.assessments)).not.toMatch(
      /average|consensus|composite|blend/i,
    );
  });

  it('shows a revised view as current and the earlier view as superseded', () => {
    const { runner } = medicalFixture();
    const claim = recordPlayerObservation(
      runner,
      NF.scout,
      OTHER_OWN_PLAYER,
      'fam-a',
    );
    const first = formTierBelief(
      runner,
      NF.gm,
      OTHER_OWN_PLAYER,
      'depth',
      claim,
    );
    const second = formTierBelief(
      runner,
      NF.gm,
      OTHER_OWN_PLAYER,
      'target',
      claim,
      first.id,
    );
    const rows = profileOf(runner.kernel.world, OTHER_OWN_PLAYER).assessments
      .rows;
    expect(rows.find((r) => r.beliefId === first.id)?.status).toBe(
      'superseded',
    );
    expect(rows.find((r) => r.beliefId === second.id)?.status).toBe('current');
  });

  it('attaches only visible evidence references to each view', () => {
    const { runner } = medicalFixture();
    const claim = recordPlayerObservation(
      runner,
      NF.scout,
      OTHER_OWN_PLAYER,
      'fam-a',
    );
    formTierBelief(runner, NF.gm, OTHER_OWN_PLAYER, 'depth', claim);
    const row = profileOf(runner.kernel.world, OTHER_OWN_PLAYER).assessments
      .rows[0]!;
    expect(row.evidenceClaimIds).toEqual([claim]);
    expect(row.evidenceSourceFamilyCount).toBe(1);
  });
});

describe('Package F player profile: medical separation', () => {
  it('keeps clearance, recommendation, report and usage as separate attributed facts', () => {
    const { world, reportedEpisodeId } = medicalFixture();
    const profile = profileOf(world, OWN_PLAYER);
    const health = profile.health!;
    expect(health.episodes).toHaveLength(1);
    const episode = health.episodes[0]!;
    expect(episode.episodeId).toBe(reportedEpisodeId);
    expect(episode.conditionKey).toBe('synthetic_knee');
    expect(episode.affectedActionKeys).toEqual(['burst']);
    // Clearance: the club's decision. Recommendation: an adviser's. They differ here.
    expect(episode.clearance).toMatchObject({
      participation: 'out',
      maxLoadUnits: 0,
    });
    expect(episode.recommendations).toHaveLength(1);
    expect(episode.recommendations[0]).toMatchObject({
      medicalPersonId: NF.scout,
      participation: 'limited',
      maxLoadUnits: 40,
    });
    expect(episode.reports).toHaveLength(1);
    expect(episode.reports[0]).toMatchObject({
      evaluatorPersonId: NF.owner,
      structuralFinding: expect.any(String),
      riskFinding: expect.any(String),
      limitationFinding: expect.any(String),
    });
    // The clearance is not presented as a recommendation, nor as actual usage.
    expect(profile.snapshot.availability).toBe('out');
    expect(health.recentUsage).toEqual([]);
  });

  it('marks an episode with a report but no clearance as under review', () => {
    const { runner } = medicalFixture();
    const w = runner.kernel.world;
    const noClearance: FootballWorld = {
      ...w,
      medical: { ...w.medical, clearances: [] },
    };
    const profile = profileOf(noClearance, OWN_PLAYER);
    expect(profile.health!.episodes[0]!.clearance).toBeNull();
    expect(profile.snapshot.availability).toBe('under_review');
    expect(profile.snapshot.attention).toContain('clearance_needed');
  });

  it('shows a later clearance as current and does not show the superseded one', () => {
    const { world } = medicalFixture();
    const first = world.medical.clearances[0]!;
    const later = {
      ...first,
      id: recordId('rec-later-clearance'),
      participation: 'full' as const,
      maxLoadUnits: null,
      supersedesClearanceId: first.id,
    };
    const next: FootballWorld = {
      ...world,
      medical: { ...world.medical, clearances: [first, later] },
    };
    const episode = profileOf(next, OWN_PLAYER).health!.episodes[0]!;
    expect(episode.clearance).toMatchObject({
      clearanceId: later.id,
      participation: 'full',
    });
    expect(profileOf(next, OWN_PLAYER).snapshot.availability).toBe('full');
  });

  it('keeps health out of profiles for players the club does not hold', () => {
    const { world } = medicalFixture();
    const rival = profileOf(world, RIVAL_PLAYER);
    expect(rival.snapshot.relationship).toBe('other_club');
    expect(rival.health).toBeNull();
    expect(rival.snapshot.availability).toBe('not_known');
  });
});

describe('Package F player profile: public facts and football history', () => {
  it('shows public contract, roster and age facts with names instead of raw ids', () => {
    const { world } = medicalFixture();
    const profile = profileOf(world, OWN_PLAYER);
    const entity = world.entities.find((e) => e.id === OWN_PLAYER)!;
    expect(profile.snapshot.name).toBe(entity.name);
    expect(profile.snapshot.relationship).toBe('own');
    expect(profile.snapshot.holderName).toBe(
      world.entities.find((e) => e.id === NF.org)!.name,
    );
    expect(profile.snapshot.ageYears).toBeGreaterThan(18);
    expect(profile.contractCareer.contract?.finalSeason).toBeGreaterThanOrEqual(
      2027,
    );
    expect(profile.contractCareer.contract?.capChargeBySeason).not.toBeNull();
  });

  it('builds football history from public resolved games only', () => {
    const world = resolveScheduledGameChange(
      selectionWorld(),
      SYNTHETIC_PACKAGE_E_RULESET,
      E_FIXTURE_1,
    ).nextWorld;
    const game = world.football.games[0]!;
    const participant = game.participationSummary.find(
      (p) => p.organizationId === NF.org,
    )!;
    const profile = profileOf(
      world,
      participant.playerId,
      GM_VIEWER,
      SYNTHETIC_PACKAGE_E_RULESET,
      'game',
    );
    expect(profile.entry).toBe('game');
    expect(profile.football.gamesPlayed).toBe(1);
    expect(profile.football.recentGames[0]).toMatchObject({
      gameId: game.id,
      plays: participant.plays,
      workloadUnits: participant.workloadUnits,
    });
    expect(profile.history.events.some((e) => e.kind === 'game')).toBe(true);
    const text = canonicalString(profile);
    expect(text).not.toContain('rngDrawStart');
    expect(text).not.toContain('medicalEpisodeIds');
    expect(text).not.toContain('gamePlanSnapshotIds');
  });

  it('lists history newest first with a stable order', () => {
    const world = resolveScheduledGameChange(
      selectionWorld(),
      SYNTHETIC_PACKAGE_E_RULESET,
      E_FIXTURE_1,
    ).nextWorld;
    const game = world.football.games[0]!;
    const playerId = game.participationSummary.find(
      (p) => p.organizationId === NF.org,
    )!.playerId;
    const events = profileOf(
      world,
      playerId,
      GM_VIEWER,
      SYNTHETIC_PACKAGE_E_RULESET,
      'history',
    ).history.events;
    const dates = events.map((e) => e.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe('Package F player profile: authority, purity and refusal', () => {
  it('shows actions disabled with a reason, never omitted, for a viewer without the right', () => {
    const { world } = medicalFixture();
    const profile = profileOf(world, OWN_PLAYER);
    const ids = profile.actions.map((a) => a.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'propose_roster_change',
        'execute_roster_change',
        'record_medical_recommendation',
        'propose_medical_clearance',
        'propose_workload',
      ]),
    );
    for (const action of profile.actions) {
      expect(action.enabled).toBe(action.disabledReason === null);
      if (!action.enabled) expect(action.disabledReason).toBe('missing_right');
    }
    const owner = profileOf(world, OWN_PLAYER, {
      organizationId: NF.org,
      actorPersonId: NF.owner,
    });
    expect(
      owner.actions.find((a) => a.id === 'propose_medical_clearance')?.enabled,
    ).toBe(true);
  });

  it('is pure: building a profile changes neither the world nor the RNG', () => {
    const { world } = medicalFixture();
    const before = fingerprintWorld(world);
    const json = JSON.stringify(world);
    const draws = world.rng.draws;
    for (const id of [OWN_PLAYER, OTHER_OWN_PLAYER, RIVAL_PLAYER])
      profileOf(world, id);
    comparePackageFPlayers(
      world,
      GM_VIEWER,
      D,
      entityId(OWN_PLAYER),
      entityId(RIVAL_PLAYER),
    );
    expect(fingerprintWorld(world)).toBe(before);
    expect(JSON.stringify(world)).toBe(json);
    expect(world.rng.draws).toBe(draws);
  });

  it('is deterministic', () => {
    const { world } = medicalFixture();
    expect(canonicalString(profileOf(world, OWN_PLAYER))).toBe(
      canonicalString(profileOf(world, OWN_PLAYER)),
    );
  });

  it('fails closed for a viewer with no role and for an unknown player', () => {
    const { world } = medicalFixture();
    expect(() =>
      profileOf(world, OWN_PLAYER, {
        organizationId: NF.org,
        actorPersonId: SP.gm,
      }),
    ).toThrow(PackageFViewError);
    expect(() => profileOf(world, 'player-does-not-exist')).toThrow(
      PackageFViewError,
    );
  });
});

describe('Package F player comparison', () => {
  it('uses identical semantic rows for both candidates and carries no blended score', () => {
    const { world } = medicalFixture();
    const cmp = comparePackageFPlayers(
      world,
      GM_VIEWER,
      D,
      entityId(OWN_PLAYER),
      entityId(RIVAL_PLAYER),
    );
    expect(cmp.left.snapshot.playerId).toBe(OWN_PLAYER);
    expect(cmp.right.snapshot.playerId).toBe(RIVAL_PLAYER);
    const keys = cmp.rows.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(
      expect.arrayContaining([
        'position',
        'age',
        'availability',
        'staff_views',
      ]),
    );
    for (const row of cmp.rows) {
      expect(row).toHaveProperty('left');
      expect(row).toHaveProperty('right');
    }
    const bad = [...allKeys(cmp)].filter((k) => FORBIDDEN_KEY.test(k));
    expect(bad).toEqual([]);
    expect(canonicalString(cmp)).not.toMatch(
      /average|consensus|composite|blend|winner|better/i,
    );
  });
});
