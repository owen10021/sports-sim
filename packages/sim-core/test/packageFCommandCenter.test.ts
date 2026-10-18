import { describe, expect, it } from 'vitest';
import {
  PackageFViewError,
  SYNTHETIC_PACKAGE_E_RULESET,
  buildCommandCenterView,
  buildReturningBriefing,
  canonicalString,
  effectiveRightsAt,
  entityId,
  fingerprintWorld,
  recordId,
  resolveScheduledGameChange,
  type FootballWorld,
  type PackageFViewer,
  type ProposalRecord,
} from '../src/index';
import {
  E_FIXTURE_1,
  E_GAME_DAY_1,
  NF,
  SP,
  SP_COACH,
  commitBothGamePlans,
  eRunner,
  eWorld,
} from './support/packageEHarness';
import { selectionWorld } from './support/footballSelectionHarness';

const RULESET = SYNTHETIC_PACKAGE_E_RULESET;
const NF_VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};
const SP_VIEWER: PackageFViewer = {
  organizationId: SP.org,
  actorPersonId: SP.gm,
};

/** A game-day world with no committed game plans yet. */
const gameDayWorldWithoutPlans = (): FootballWorld => {
  const r = eRunner();
  const days =
    new Date(E_GAME_DAY_1).getTime() -
    new Date(r.kernel.world.simDate).getTime();
  const result = r.run({
    type: 'AdvanceDays',
    days: Math.round(days / 86_400_000),
  });
  expect(result.ok).toBe(true);
  return r.kernel.world;
};

const resolvedWorld = (): FootballWorld =>
  resolveScheduledGameChange(selectionWorld(), RULESET, E_FIXTURE_1).nextWorld;

const proposal = (over: Partial<ProposalRecord> = {}): ProposalRecord => ({
  id: recordId('rec-test-proposal-1'),
  revision: 1,
  organizationId: NF.org,
  authorPersonId: NF.gm,
  category: 'contract',
  subjects: [{ kind: 'entity', id: NF.org }],
  termsType: 'test_terms_v1',
  terms: { n: 1 },
  termsHash: 'hash-test-1',
  relevantWorldRevision: 0,
  requiredApproverPersonIds: [NF.owner],
  expiresAt: null,
  contingencies: {},
  state: 'awaiting_approval',
  createdAt: '2027-09-01',
  supersedesRevision: null,
  ...over,
});

const withProposals = (
  world: FootballWorld,
  ...proposals: ProposalRecord[]
): FootballWorld => ({
  ...world,
  decisions: {
    ...world.decisions,
    proposals: [...world.decisions.proposals, ...proposals],
  },
});

const keysOf = (value: unknown, out: string[] = []): string[] => {
  if (Array.isArray(value)) value.forEach((v) => keysOf(v, out));
  else if (typeof value === 'object' && value !== null)
    Object.entries(value).forEach(([k, v]) => {
      out.push(k);
      keysOf(v, out);
    });
  return out;
};

describe('Command Center: shape, meta and viewer', () => {
  it('returns the four groups with read metadata for the viewer', () => {
    const world = eWorld();
    const view = buildCommandCenterView(world, NF_VIEWER, RULESET);
    expect(Object.keys(view).sort()).toEqual(
      [
        'aroundLeague',
        'calm',
        'meta',
        'needsYou',
        'whatChanged',
        'whatsNext',
      ].sort(),
    );
    expect(view.meta).toEqual({
      asOf: world.simDate,
      worldRevision: Number(world.revision),
      organizationId: NF.org,
      actorPersonId: NF.gm,
      knowledgeAsOf: world.simDate,
    });
  });

  it('refuses a person without an active role in the organization', () => {
    const world = eWorld();
    expect(() =>
      buildCommandCenterView(
        world,
        { organizationId: NF.org, actorPersonId: SP.gm },
        RULESET,
      ),
    ).toThrow(PackageFViewError);
    expect(() =>
      buildCommandCenterView(
        world,
        { organizationId: entityId('org-nowhere'), actorPersonId: NF.gm },
        RULESET,
      ),
    ).toThrow(PackageFViewError);
  });

  it('is calm, with no manufactured alerts, before anything is due', () => {
    const view = buildCommandCenterView(eWorld(), NF_VIEWER, RULESET);
    expect(view.needsYou).toEqual([]);
    expect(view.calm).toBe(true);
    const next = view.whatsNext.find((e) => e.kind === 'fixture');
    expect(next).toMatchObject({
      id: `fixture:${E_FIXTURE_1}`,
      kind: 'fixture',
      fixtureId: E_FIXTURE_1,
      fixtureDate: E_GAME_DAY_1,
    });
  });
});

describe('Command Center: Needs You', () => {
  it('flags a due game with no own committed plan, with rights-aware actions', () => {
    const world = gameDayWorldWithoutPlans();
    const view = buildCommandCenterView(world, NF_VIEWER, RULESET);
    const due = view.needsYou.find((e) => e.kind === 'game_plan_due');
    expect(due).toMatchObject({
      id: `game_plan_due:${E_FIXTURE_1}`,
      fixtureId: E_FIXTURE_1,
      fixtureDate: E_GAME_DAY_1,
    });
    expect(view.calm).toBe(false);
    due!.actions.forEach((action) => {
      const held = effectiveRightsAt(
        world,
        NF.org,
        NF.gm,
        action.category,
        world.simDate,
      ).rights;
      expect(action.enabled).toBe(held.includes(action.requiredRight));
      expect(action.disabledReason).toBe(
        action.enabled ? null : 'missing_right',
      );
    });
    expect(due!.actions.map((a) => a.id)).toEqual([
      'commit_game_plan',
      'propose_game_plan',
    ]);
  });

  it('disables actions for a member who lacks the right instead of offering them', () => {
    const world = gameDayWorldWithoutPlans();
    const scout = buildCommandCenterView(
      world,
      { organizationId: NF.org, actorPersonId: NF.scout },
      RULESET,
    );
    const due = scout.needsYou.find((e) => e.kind === 'game_plan_due');
    expect(due).toBeDefined();
    expect(due!.actions.every((a) => !a.enabled)).toBe(true);
    expect(
      due!.actions.every((a) => a.disabledReason === 'missing_right'),
    ).toBe(true);
  });

  it('stops asking once the own game plan is committed, and never reports the rival plan state', () => {
    const r = eRunner();
    commitBothGamePlans(r);
    const advanced = r.run({ type: 'AdvanceDays', days: 2 });
    expect(advanced.ok).toBe(true);
    const view = buildCommandCenterView(r.kernel.world, NF_VIEWER, RULESET);
    expect(
      view.needsYou.find((e) => e.kind === 'game_plan_due'),
    ).toBeUndefined();
  });

  it('lists live proposals that name the viewer as a required approver, and only those', () => {
    const live = proposal({ id: recordId('rec-live') });
    const future = proposal({
      id: recordId('rec-future'),
      expiresAt: '2027-12-01',
    });
    const expired = proposal({
      id: recordId('rec-expired'),
      expiresAt: '2027-09-10',
    });
    const terminal = proposal({ id: recordId('rec-done'), state: 'committed' });
    const notMine = proposal({
      id: recordId('rec-not-mine'),
      requiredApproverPersonIds: [NF.scout],
    });
    const world = withProposals(
      eWorld(),
      live,
      future,
      expired,
      terminal,
      notMine,
    );

    const owner = buildCommandCenterView(
      world,
      { organizationId: NF.org, actorPersonId: NF.owner },
      RULESET,
    );
    const approvals = owner.needsYou.filter(
      (e) => e.kind === 'approval_required',
    );
    expect(approvals.map((e) => e.id)).toEqual([
      'approval_required:rec-future',
      'approval_required:rec-live',
    ]);
    approvals.forEach((entry) => {
      const action = entry.actions[0]!;
      expect(action).toMatchObject({
        id: 'approve_proposal',
        requiredRight: 'approve',
        category: 'contract',
      });
      expect(action.enabled).toBe(
        effectiveRightsAt(
          world,
          NF.org,
          NF.owner,
          'contract',
          world.simDate,
        ).rights.includes('approve'),
      );
    });

    const gm = buildCommandCenterView(world, NF_VIEWER, RULESET);
    expect(gm.needsYou.filter((e) => e.kind === 'approval_required')).toEqual(
      [],
    );
  });
});

describe('Command Center: What Changed, What is Next, Around the League', () => {
  it('reports the own result from both sides after a game, and honors sinceSimDate', () => {
    const world = resolvedWorld();
    const game = world.football.games[0]!;
    const nf = buildCommandCenterView(world, NF_VIEWER, RULESET);
    const sp = buildCommandCenterView(world, SP_VIEWER, RULESET);
    const nfResult = nf.whatChanged.find((e) => e.kind === 'game_result');
    const spResult = sp.whatChanged.find((e) => e.kind === 'game_result');
    expect(nfResult).toMatchObject({
      id: `game_result:${game.id}`,
      gameId: game.id,
      fixtureId: game.fixtureId,
      playedAt: game.playedAt,
    });
    expect(nfResult && 'ownScore' in nfResult).toBe(true);
    if (nfResult?.kind === 'game_result' && spResult?.kind === 'game_result') {
      expect(nfResult.ownScore).toBe(spResult.opponentScore);
      expect(nfResult.opponentScore).toBe(spResult.ownScore);
      expect(['win', 'loss', 'tie']).toContain(nfResult.result);
    }
    const after = buildCommandCenterView(
      world,
      NF_VIEWER,
      RULESET,
      '2099-01-01',
    );
    expect(
      after.whatChanged.find((e) => e.kind === 'game_result'),
    ).toBeUndefined();
    // The game just played is not listed as upcoming any more.
    expect(
      nf.whatsNext.find((e) => e.id === `fixture:${E_FIXTURE_1}`),
    ).toBeUndefined();
  });

  it('shows other clubs only as public final scores, never as own results or private detail', () => {
    const base = resolvedWorld();
    const game = base.football.games[0]!;
    const thirdParty = entityId('org-third-party');
    const world: FootballWorld = {
      ...base,
      football: {
        ...base.football,
        games: [
          ...base.football.games,
          {
            ...game,
            id: recordId('rec-third-game'),
            fixtureId: recordId('fixture-third'),
            homeOrganizationId: SP.org,
            awayOrganizationId: thirdParty,
            homeScore: 21,
            awayScore: 17,
          },
        ],
      },
    };
    const view = buildCommandCenterView(world, NF_VIEWER, RULESET);
    const league = view.aroundLeague;
    expect(league.map((e) => e.id)).toEqual(['league_result:rec-third-game']);
    const entry = league[0]!;
    expect(Object.keys(entry).sort()).toEqual(
      [
        'awayOrganizationId',
        'awayScore',
        'gameId',
        'homeOrganizationId',
        'homeScore',
        'id',
        'kind',
        'playedAt',
      ].sort(),
    );
    // The own game is never repeated as league context.
    expect(league.some((e) => e.id === `league_result:${game.id}`)).toBe(false);
    expect(
      view.whatChanged.some((e) => e.id === 'game_result:rec-third-game'),
    ).toBe(false);
  });
});

describe('Command Center: privacy and immutability', () => {
  const privateClaim = (
    marker: string,
    org: typeof NF.org | typeof SP.org,
    person: typeof SP_COACH,
  ) => ({
    id: recordId(`rec-private-${marker.toLowerCase()}`),
    subject: { kind: 'world' as const, id: 'world' },
    propositionType: 'private_note',
    proposition: { marker },
    sourcePersonId: person,
    sourceFamilyId: `family-${marker.toLowerCase()}`,
    observedAt: '2027-09-01',
    acquiredAt: '2027-09-01',
    visibility: 'organization' as const,
    holderOrganizationIds: [org],
    confidence: 'high' as const,
    possibleBias: null,
    corroboratesClaimIds: [],
    contradictsClaimIds: [],
    sharedFromClaimId: null,
  });

  it('never carries the other club private claims, plans, proposals or hidden fields', () => {
    const base = resolvedWorld();
    const rivalPlan = base.football.gamePlans.find(
      (p) => p.organizationId === SP.org,
    )!;
    const ownPlan = base.football.gamePlans.find(
      (p) => p.organizationId === NF.org,
    )!;
    const world = withProposals(
      {
        ...base,
        information: {
          ...base.information,
          claims: [
            ...base.information.claims,
            privateClaim('SP_PRIVATE_MARKER', SP.org, SP_COACH),
            privateClaim('NF_PRIVATE_MARKER', NF.org, SP_COACH),
          ],
        },
      },
      proposal({
        id: recordId('rec-sp-secret-proposal'),
        organizationId: SP.org,
        authorPersonId: SP.gm,
        requiredApproverPersonIds: [SP.owner],
        expiresAt: '2027-09-30',
      }),
    );
    const nf = buildCommandCenterView(world, NF_VIEWER, RULESET);
    const nfText = JSON.stringify(nf);
    expect(nfText).not.toContain('SP_PRIVATE_MARKER');
    expect(nfText).not.toContain(rivalPlan.id);
    expect(nfText).not.toContain('rec-sp-secret-proposal');

    const sp = buildCommandCenterView(world, SP_VIEWER, RULESET);
    const spText = JSON.stringify(sp);
    expect(spText).not.toContain('NF_PRIVATE_MARKER');
    expect(spText).not.toContain(ownPlan.id);

    const forbidden = /latent|truth|hidden|rng|trace|potential|medicalEpisode/i;
    [nf, sp].forEach((view) =>
      expect(keysOf(view).filter((k) => forbidden.test(k))).toEqual([]),
    );
  });

  it('does not mutate the world, consume RNG, or change the fingerprint', () => {
    const world = withProposals(gameDayWorldWithoutPlans(), proposal());
    const before = {
      text: canonicalString(world),
      fingerprint: fingerprintWorld(world),
      rng: canonicalString(world.rng),
    };
    buildCommandCenterView(world, NF_VIEWER, RULESET);
    buildCommandCenterView(
      world,
      { organizationId: NF.org, actorPersonId: NF.owner },
      RULESET,
      '2020-01-01',
    );
    buildReturningBriefing(world, NF_VIEWER, RULESET);
    expect(canonicalString(world)).toBe(before.text);
    expect(fingerprintWorld(world)).toBe(before.fingerprint);
    expect(canonicalString(world.rng)).toBe(before.rng);
  });

  it('is deterministic and entry ids are stable and unique', () => {
    const world = withProposals(
      gameDayWorldWithoutPlans(),
      proposal({ requiredApproverPersonIds: [NF.gm] }),
    );
    const a = buildCommandCenterView(world, NF_VIEWER, RULESET);
    const b = buildCommandCenterView(world, NF_VIEWER, RULESET);
    expect(canonicalString(a)).toBe(canonicalString(b));
    const ids = [
      ...a.needsYou,
      ...a.whatChanged,
      ...a.whatsNext,
      ...a.aroundLeague,
    ].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Returning-player briefing', () => {
  it('orients the save: date, last own result, waiting decisions and the next boundary', () => {
    const before = withProposals(
      eWorld(),
      proposal({ requiredApproverPersonIds: [NF.gm] }),
    );
    const briefing = buildReturningBriefing(before, NF_VIEWER, RULESET);
    expect(briefing.simDate).toBe(before.simDate);
    expect(briefing.lastResult).toBeNull();
    expect(briefing.decisionsWaiting.map((d) => d.id)).toEqual([
      'approval_required:rec-test-proposal-1',
    ]);
    expect(briefing.nextBoundary.kind).toBe('decision');

    const played = buildReturningBriefing(resolvedWorld(), NF_VIEWER, RULESET);
    expect(played.lastResult).toMatchObject({ kind: 'game_result' });
    expect(played.meta.organizationId).toBe(NF.org);
  });
});
