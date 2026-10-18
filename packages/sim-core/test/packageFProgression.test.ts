import { describe, expect, it } from 'vitest';
import {
  SYNTHETIC_PACKAGE_E_RULESET,
  SimDate,
  canonicalString,
  fingerprintWorld,
  nextMeaningfulBoundary,
  recordId,
  resolveScheduledGameChange,
  type FootballWorld,
  type PackageFViewer,
  type ProposalRecord,
} from '../src/index';
import {
  E_FIXTURE_1,
  E_FIXTURE_2,
  E_GAME_DAY_1,
  E_PREGAME,
  NF,
  SP,
  commitBothGamePlans,
  eRunner,
  eWorld,
} from './support/packageEHarness';
import { selectionWorld } from './support/footballSelectionHarness';

const RULESET = SYNTHETIC_PACKAGE_E_RULESET;
const MAX = RULESET.rules.maxAdvanceDaysPerCommand;
const NF_VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};

const proposal = (over: Partial<ProposalRecord> = {}): ProposalRecord => ({
  id: recordId('rec-prog-proposal'),
  revision: 1,
  organizationId: NF.org,
  authorPersonId: NF.gm,
  category: 'contract',
  subjects: [{ kind: 'entity', id: NF.org }],
  termsType: 'test_terms_v1',
  terms: { n: 1 },
  termsHash: 'hash-prog-1',
  relevantWorldRevision: 0,
  requiredApproverPersonIds: [],
  expiresAt: null,
  contingencies: {},
  state: 'submitted',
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

const withoutFixtures = (world: FootballWorld): FootballWorld => ({
  ...world,
  football: { ...world.football, fixtures: [] },
});

const daysTo = (world: FootballWorld, iso: string): number =>
  SimDate.parse(iso).daysSince(SimDate.parse(world.simDate));

describe('nextMeaningfulBoundary: unresolved scheduled fixtures stop advancement', () => {
  it('stops at the next fixture and the stated maximum is exactly what the kernel accepts', () => {
    const r = eRunner();
    const boundary = nextMeaningfulBoundary(r.kernel.world, NF_VIEWER, RULESET);
    expect(boundary).toMatchObject({
      kind: 'fixture',
      targetDate: E_GAME_DAY_1,
      maxAdvanceDays: daysTo(r.kernel.world, E_GAME_DAY_1),
      blockingIds: [E_FIXTURE_1],
    });
    // One day past the boundary is refused by the real kernel...
    const past = eRunner();
    const refused = past.run({
      type: 'AdvanceDays',
      days: boundary.maxAdvanceDays + 1,
    });
    expect(refused.ok).toBe(false);
    // ...and exactly the maximum is accepted.
    const at = eRunner();
    expect(
      at.run({ type: 'AdvanceDays', days: boundary.maxAdvanceDays }).ok,
    ).toBe(true);
    expect(at.kernel.world.simDate).toBe(boundary.targetDate);
  });

  it('on game day with plans committed the due fixture blocks all advancement (max 0)', () => {
    const world = selectionWorld();
    const boundary = nextMeaningfulBoundary(world, NF_VIEWER, RULESET);
    expect(boundary).toMatchObject({
      kind: 'fixture',
      targetDate: world.simDate,
      maxAdvanceDays: 0,
      blockingIds: [E_FIXTURE_1],
    });
  });

  it('moves on to the following fixture once the game is resolved, without advancing itself', () => {
    const resolved = resolveScheduledGameChange(
      selectionWorld(),
      RULESET,
      E_FIXTURE_1,
    ).nextWorld;
    const boundary = nextMeaningfulBoundary(resolved, NF_VIEWER, RULESET);
    expect(boundary.kind).toBe('fixture');
    expect(boundary.blockingIds).toEqual([E_FIXTURE_2]);
    expect(boundary.maxAdvanceDays).toBeGreaterThan(0);
    expect(boundary.maxAdvanceDays).toBeLessThanOrEqual(MAX);
  });

  it('is capped by the ruleset maximum advance when the next fixture is further away', () => {
    const world = eWorld();
    const farFixture: FootballWorld = {
      ...world,
      football: {
        ...world.football,
        fixtures: world.football.fixtures.map((f) => ({
          ...f,
          fixtureDate: SimDate.parse(world.simDate)
            .addDays(MAX + 40)
            .toISO(),
        })),
      },
    };
    const boundary = nextMeaningfulBoundary(farFixture, NF_VIEWER, RULESET);
    expect(boundary.maxAdvanceDays).toBe(MAX);
    expect(boundary.targetDate).toBe(
      SimDate.parse(world.simDate).addDays(MAX).toISO(),
    );
  });
});

describe('nextMeaningfulBoundary: decisions, deadlines and calm stretches', () => {
  it('a waiting decision for the viewer blocks Continue (max 0) ahead of everything else', () => {
    const world = withProposals(
      eWorld(),
      proposal({
        state: 'awaiting_approval',
        requiredApproverPersonIds: [NF.gm],
      }),
    );
    const boundary = nextMeaningfulBoundary(world, NF_VIEWER, RULESET);
    expect(boundary).toMatchObject({
      kind: 'decision',
      targetDate: world.simDate,
      maxAdvanceDays: 0,
      blockingIds: ['approval_required:rec-prog-proposal'],
    });
  });

  it('an overdue own game plan is a decision, not a silent fixture stop', () => {
    const r = eRunner();
    r.run({ type: 'AdvanceDays', days: 2 });
    const boundary = nextMeaningfulBoundary(r.kernel.world, NF_VIEWER, RULESET);
    expect(boundary.kind).toBe('decision');
    expect(boundary.maxAdvanceDays).toBe(0);
    expect(boundary.blockingIds).toEqual([`game_plan_due:${E_FIXTURE_1}`]);
  });

  it('a live own proposal deadline stops on its last live day, before the later fixture', () => {
    // Expires (exclusive) on 09-12: last live day is 09-11, one day ahead of 09-10.
    const world = withProposals(
      eWorld(),
      proposal({ expiresAt: E_GAME_DAY_1 }),
    );
    const boundary = nextMeaningfulBoundary(world, NF_VIEWER, RULESET);
    expect(boundary).toMatchObject({
      kind: 'deadline',
      targetDate: '2027-09-11',
      maxAdvanceDays: 1,
      blockingIds: ['proposal_deadline:rec-prog-proposal'],
    });
  });

  it('ignores expired, terminal, other-club and not-mine proposals', () => {
    const world = withProposals(
      eWorld(),
      proposal({ id: recordId('rec-expired'), expiresAt: E_PREGAME }),
      proposal({
        id: recordId('rec-done'),
        state: 'committed',
        expiresAt: '2027-09-11',
      }),
      proposal({
        id: recordId('rec-sp'),
        organizationId: SP.org,
        authorPersonId: SP.gm,
        expiresAt: '2027-09-11',
      }),
      proposal({
        id: recordId('rec-other-author'),
        authorPersonId: NF.scout,
        expiresAt: '2027-09-11',
      }),
    );
    const boundary = nextMeaningfulBoundary(world, NF_VIEWER, RULESET);
    expect(boundary.kind).toBe('fixture');
    expect(boundary.targetDate).toBe(E_GAME_DAY_1);
  });

  it('does not strand Continue on the last live day of a deadline', () => {
    const world = withProposals(
      eWorld(),
      proposal({ expiresAt: '2027-09-11' }),
    );
    // Last live day is today: nothing to stop for ahead, so the fixture is next.
    expect(nextMeaningfulBoundary(world, NF_VIEWER, RULESET)).toMatchObject({
      kind: 'fixture',
      targetDate: E_GAME_DAY_1,
    });
  });

  it('a calm stretch with nothing scheduled returns a future calendar target at the legal maximum', () => {
    const world = withoutFixtures(eWorld());
    const boundary = nextMeaningfulBoundary(world, NF_VIEWER, RULESET);
    expect(boundary).toEqual({
      kind: 'calendar',
      targetDate: SimDate.parse(world.simDate).addDays(MAX).toISO(),
      maxAdvanceDays: MAX,
      blockingIds: [],
    });
  });
});

describe('nextMeaningfulBoundary: purity', () => {
  it('never mutates the world, consumes RNG, or resolves a game', () => {
    const worlds = [
      eWorld(),
      selectionWorld(),
      withProposals(eWorld(), proposal({ expiresAt: E_GAME_DAY_1 })),
      withoutFixtures(eWorld()),
    ];
    worlds.forEach((world) => {
      const before = {
        text: canonicalString(world),
        fingerprint: fingerprintWorld(world),
        rng: canonicalString(world.rng),
        games: world.football.games.length,
      };
      const first = nextMeaningfulBoundary(world, NF_VIEWER, RULESET);
      const second = nextMeaningfulBoundary(world, NF_VIEWER, RULESET);
      expect(canonicalString(first)).toBe(canonicalString(second));
      expect(canonicalString(world)).toBe(before.text);
      expect(fingerprintWorld(world)).toBe(before.fingerprint);
      expect(canonicalString(world.rng)).toBe(before.rng);
      expect(world.football.games.length).toBe(before.games);
    });
  });

  it('is unaffected by the other club private state', () => {
    const r = eRunner();
    commitBothGamePlans(r);
    const base = r.kernel.world;
    const withRivalDeadline = withProposals(
      base,
      proposal({
        id: recordId('rec-sp-deadline'),
        organizationId: SP.org,
        authorPersonId: SP.gm,
        expiresAt: '2027-09-11',
      }),
    );
    expect(
      canonicalString(
        nextMeaningfulBoundary(withRivalDeadline, NF_VIEWER, RULESET),
      ),
    ).toBe(canonicalString(nextMeaningfulBoundary(base, NF_VIEWER, RULESET)));
  });
});
