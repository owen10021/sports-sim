import { describe, expect, it } from 'vitest';
import {
  WorldKernel,
  preseasonFinalReductionProblems,
  requireTransactionRules,
  type FootballWorld,
  type RosterDesignation,
  type RosterStatus,
} from '../src/index';
import { newVariantKernel, rulesetOf } from './support/packageCHarness';
import {
  codeOf,
  messageOf,
  okResult,
  runnerFor,
  snapshotOf,
  type Runner,
} from './support/orgHarness';

const TARGET = 'player-nf-01';
const NF_RESERVE = 'player-nf-04';

type CutdownOptions = {
  readonly date?: string;
  readonly designation?: RosterDesignation;
  readonly status?: RosterStatus;
  readonly includePolicy?: boolean;
  readonly activeLimit?: number;
  readonly reserveLimit?: number;
  readonly practiceSquadLimit?: number;
  readonly promoteNorthfieldReserve?: boolean;
};

const cutdownHarness = (options: CutdownOptions = {}) => {
  const {
    date = '2026-08-30',
    designation,
    status = 'active',
    includePolicy = true,
    activeLimit = 10,
    reserveLimit = 4,
    practiceSquadLimit = 4,
    promoteNorthfieldReserve = false,
  } = options;
  const base = newVariantKernel((tx) => ({
    ...tx,
    seasonRules: tx.seasonRules.map((season) =>
      Number(season.season) === 2026
        ? {
            ...season,
            activeRosterLimit: activeLimit,
            reserveRosterLimit: reserveLimit,
            practiceSquadLimit,
            ...(includePolicy
              ? {
                  rosterDesignationPolicy: {
                    version: 'nfl_2026_preseason_designations_v1',
                    finalReductionDate: '2026-08-30',
                  },
                }
              : {}),
          }
        : season,
    ),
  }));
  const baseWorld = base.world;
  const world: FootballWorld = {
    ...baseWorld,
    simDate: date,
    roster: {
      ...baseWorld.roster,
      rights: baseWorld.roster.rights.map((right) => ({
        ...right,
        effectiveFrom: '2026-08-01',
      })),
      memberships: baseWorld.roster.memberships.map((membership) => {
        const common = {
          ...membership,
          effectiveFrom: '2026-08-01',
        };
        if (membership.playerId === TARGET) {
          return {
            ...common,
            status,
            ...(designation === undefined ? {} : { designation }),
          };
        }
        if (promoteNorthfieldReserve && membership.playerId === NF_RESERVE) {
          return { ...common, status: 'active' as const };
        }
        return common;
      }),
    },
  };
  const ruleset = rulesetOf(base);
  return {
    runner: runnerFor(WorldKernel.fromGenesis(world, ruleset)),
    ruleset,
  };
};

const problemsAt = (options: CutdownOptions = {}) => {
  const { runner, ruleset } = cutdownHarness(options);
  return preseasonFinalReductionProblems(
    runner.kernel.world,
    requireTransactionRules(ruleset),
    '2026-08-30',
  );
};

describe('preseasonFinalReductionProblems', () => {
  it('reports unresolved Active/PUP, Active/NFI and international-exempt memberships deterministically', () => {
    for (const designation of ['pup', 'nfi', 'international_exempt'] as const) {
      expect(problemsAt({ designation })).toEqual([
        {
          code: 'unresolved_preseason_designation',
          organizationId: 'org-northfield',
          playerId: TARGET,
          status: 'active',
          designation,
        },
      ]);
    }
  });

  it('allows Reserve/PUP and Reserve/NFI at final reduction', () => {
    expect(problemsAt({ designation: 'pup', status: 'reserve' })).toEqual([]);
    expect(problemsAt({ designation: 'nfi', status: 'reserve' })).toEqual([]);
  });

  it('reports an over-limit roster bucket without changing any membership', () => {
    expect(
      problemsAt({
        activeLimit: 3,
        promoteNorthfieldReserve: true,
      }),
    ).toEqual([
      {
        code: 'roster_limit_exceeded',
        organizationId: 'org-northfield',
        status: 'active',
        count: 4,
        limit: 3,
        excess: 1,
      },
    ]);
  });

  it('checks reserve and practice-squad limits too', () => {
    const reserve = problemsAt({ reserveLimit: 0 }).filter(
      (problem) =>
        problem.code === 'roster_limit_exceeded' &&
        problem.status === 'reserve',
    );
    expect(reserve.map((problem) => problem.organizationId)).toEqual([
      'org-eastbrook',
      'org-northfield',
      'org-southport',
      'org-westlake',
    ]);

    const practice = problemsAt({ practiceSquadLimit: 0 }).filter(
      (problem) =>
        problem.code === 'roster_limit_exceeded' &&
        problem.status === 'practice_squad',
    );
    expect(practice.map((problem) => problem.organizationId)).toEqual([
      'org-northfield',
      'org-southport',
    ]);
  });
});

const advance = (r: Runner, days: number) =>
  r.run({ type: 'AdvanceDays', days });

describe('final-reduction calendar gate', () => {
  it('allows advancing to August 30 even when cutdown work is unresolved', () => {
    const { runner } = cutdownHarness({
      date: '2026-08-29',
      designation: 'pup',
    });
    const result = okResult(advance(runner, 1));
    expect(result.world.simDate).toBe('2026-08-30');
  });

  it.each(['pup', 'nfi', 'international_exempt'] as const)(
    'rejects crossing beyond August 30 with unresolved Active/%s before any mutation',
    (designation) => {
      const { runner } = cutdownHarness({
        date: '2026-08-29',
        designation,
      });
      const before = snapshotOf(runner.kernel);
      const result = advance(runner, 2);

      expect(codeOf(result)).toBe('INVALID_PAYLOAD');
      expect(messageOf(result)).toContain('final roster reduction');
      expect(messageOf(result)).toContain(TARGET);
      expect(snapshotOf(runner.kernel)).toEqual(before);
    },
  );

  it('rejects August 30 -> August 31 while a club is over its active limit', () => {
    const { runner } = cutdownHarness({
      activeLimit: 3,
      promoteNorthfieldReserve: true,
    });
    const before = snapshotOf(runner.kernel);
    const result = advance(runner, 1);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('org-northfield');
    expect(messageOf(result)).toContain('active 4/3');
    expect(snapshotOf(runner.kernel)).toEqual(before);
  });

  it('advances once the deadline state is compliant', () => {
    const { runner } = cutdownHarness({
      designation: 'pup',
      status: 'reserve',
    });
    const result = okResult(advance(runner, 1));
    expect(result.world.simDate).toBe('2026-08-31');
  });

  it('preserves legacy calendar behavior when the ruleset omits the policy', () => {
    const { runner } = cutdownHarness({
      date: '2026-08-29',
      designation: 'pup',
      includePolicy: false,
    });
    const result = okResult(advance(runner, 2));
    expect(result.world.simDate).toBe('2026-08-31');
  });
});
