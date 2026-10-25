import { describe, expect, it } from 'vitest';
import {
  ManifestFormatError,
  SYNTHETIC_PACKAGE_C_RULESET,
  WorldKernel,
  parseTransactionRulesV1,
  rosterDesignationPolicyForDate,
  type ExecuteResult,
  type FootballWorld,
  type RosterDesignation,
} from '../src/index';
import { NF, newVariantKernel, rulesetOf } from './support/packageCHarness';
import {
  codeOf,
  messageOf,
  okResult,
  runnerFor,
  snapshotOf,
  type Runner,
} from './support/orgHarness';

const rawTransactions = (): Record<string, any> =>
  JSON.parse(
    JSON.stringify(SYNTHETIC_PACKAGE_C_RULESET.rules.transactions),
  ) as Record<string, any>;

const with2026DesignationPolicy = () => {
  const raw = rawTransactions();
  const season = raw.seasonRules.find((row: any) => row.season === 2026)!;
  season.rosterDesignationPolicy = {
    version: 'nfl_2026_preseason_designations_v1',
    finalReductionDate: '2026-08-30',
  };
  return raw;
};

describe('2026 preseason roster designation transition policy', () => {
  it('parses the exact 2026 final-reduction policy and resolves it by date', () => {
    const tx = parseTransactionRulesV1(
      with2026DesignationPolicy(),
      'transactions',
    );
    const season = tx.seasonRules.find((row) => row.season === 2026)!;

    expect(season.rosterDesignationPolicy).toEqual({
      version: 'nfl_2026_preseason_designations_v1',
      finalReductionDate: '2026-08-30',
    });
    expect(rosterDesignationPolicyForDate(tx, '2026-08-30')).toEqual(
      season.rosterDesignationPolicy,
    );
  });

  it('rejects a wrong policy version or final-reduction date', () => {
    const wrongVersion = with2026DesignationPolicy();
    wrongVersion.seasonRules.find(
      (row: any) => row.season === 2026,
    )!.rosterDesignationPolicy.version = 'other';
    expect(() => parseTransactionRulesV1(wrongVersion, 'transactions')).toThrow(
      ManifestFormatError,
    );

    const wrongDate = with2026DesignationPolicy();
    wrongDate.seasonRules.find(
      (row: any) => row.season === 2026,
    )!.rosterDesignationPolicy.finalReductionDate = '2026-08-29';
    expect(() => parseTransactionRulesV1(wrongDate, 'transactions')).toThrow(
      ManifestFormatError,
    );
  });

  it('keeps legacy season rules structurally unchanged when the policy is omitted', () => {
    const tx = parseTransactionRulesV1(rawTransactions(), 'transactions');
    const season = tx.seasonRules.find((row) => row.season === 2026)!;

    expect('rosterDesignationPolicy' in season).toBe(false);
    expect(rosterDesignationPolicyForDate(tx, '2026-08-05')).toBeUndefined();
  });
});

const TERMS_TYPE = 'roster_designation_transition_v1';
const TARGET = 'player-nf-01';

type TransitionAction =
  | 'pup_clear_to_active'
  | 'nfi_clear_to_active'
  | 'pup_to_reserve'
  | 'nfi_to_reserve'
  | 'international_exempt_clear'
  | 'pup_reserve_to_active'
  | 'nfi_reserve_to_active'
  | 'pup_reserve_begin_practice'
  | 'nfi_reserve_begin_practice';

const designationRunner = (
  designation: RosterDesignation,
  date = '2026-08-30',
  reserveLimit?: number,
  includePolicy = true,
  status: 'active' | 'reserve' = 'active',
  completedGames = 0,
): Runner => {
  const base = newVariantKernel((tx) => ({
    ...tx,
    seasonRules: tx.seasonRules.map((season) =>
      Number(season.season) === 2026
        ? {
            ...season,
            ...(reserveLimit === undefined
              ? {}
              : { reserveRosterLimit: reserveLimit }),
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
    people: {
      ...baseWorld.people,
      roleEpisodes: baseWorld.people.roleEpisodes.map((episode) => ({
        ...episode,
        startDate: '2026-01-01',
      })),
    },
    authority: {
      ...baseWorld.authority,
      grants: baseWorld.authority.grants.map((grant) => ({
        ...grant,
        effectiveFrom: '2026-01-01',
      })),
    },
    roster: {
      ...baseWorld.roster,
      rights: baseWorld.roster.rights.map((right) =>
        right.playerId === TARGET
          ? { ...right, effectiveFrom: '2026-08-01' }
          : right,
      ),
      memberships: baseWorld.roster.memberships.map((membership) =>
        membership.playerId === TARGET && membership.effectiveUntil === null
          ? {
              ...membership,
              status,
              designation,
              effectiveFrom: '2026-08-01',
            }
          : membership,
      ),
    },
  };
  const opponent =
    baseWorld.entities.find(
      (entity) => entity.kind === 'organization' && entity.id !== NF.org,
    )?.id ?? ('org-return-opponent' as never);
  const worldWithGames: FootballWorld = {
    ...world,
    football: {
      ...world.football,
      fixtures: Array.from({ length: completedGames }, (_, index) => ({
        id: `rec-return-${index + 1}` as never,
        fixtureDate: `2026-09-${String(9 + index * 7).padStart(2, '0')}`,
        homeOrganizationId: NF.org as never,
        awayOrganizationId: opponent,
        rulesProfileKey: 'nfl',
        status: 'final' as const,
        finalGameId: `rec-return-final-${index + 1}` as never,
      })),
    },
  };
  return runnerFor(WorldKernel.fromGenesis(worldWithGames, rulesetOf(base)));
};

const submitTransition = (
  r: Runner,
  action: TransitionAction,
  extra: Record<string, unknown> = {},
) =>
  okResult(
    r.run({
      type: 'SubmitProposal',
      organizationId: NF.org,
      actingPersonId: NF.gm,
      category: 'roster',
      subjects: [{ kind: 'entity', id: TARGET }],
      termsType: TERMS_TYPE,
      terms: { playerId: TARGET, action },
      requiredApproverPersonIds: [],
      expiresAt: null,
      contingencies: {},
      ...extra,
    }),
  );

const lastProposalId = (r: Runner): string =>
  r.kernel.world.decisions.proposals.at(-1)!.id;

const executeLatestTransition = (
  r: Runner,
  extra: Record<string, unknown> = {},
): ExecuteResult =>
  r.run({
    type: 'CommitRosterDesignationTransitionProposal',
    actingPersonId: NF.gm,
    proposalId: lastProposalId(r),
    expectedRevision: 1,
    beliefIds: [],
    evidenceClaimIds: [],
    rationale: { note: 'resolve preseason list status' },
    ...extra,
  });

const commitTransition = (
  r: Runner,
  action: TransitionAction,
  extra: Record<string, unknown> = {},
): ExecuteResult => {
  submitTransition(r, action);
  return executeLatestTransition(r, extra);
};

const currentMembership = (r: Runner) =>
  r.kernel.world.roster.memberships.find(
    (membership) =>
      membership.playerId === TARGET && membership.effectiveUntil === null,
  )!;

const eventTypes = (result: ExecuteResult): readonly string[] =>
  result.ok ? result.events.map((event) => event.type) : [];

describe('CommitRosterDesignationTransitionProposal', () => {
  it.each([
    ['pup', 'pup_clear_to_active'],
    ['nfi', 'nfi_clear_to_active'],
  ] as const)(
    'clears Active/%s without manufacturing medical state',
    (designation, action) => {
      const r = designationRunner(designation, '2026-08-20');
      const rightsBefore = r.kernel.world.roster.rights;
      const medicalBefore = r.kernel.world.medical;
      const result = okResult(commitTransition(r, action));

      expect(currentMembership(r)).toMatchObject({ status: 'active' });
      expect(currentMembership(r).designation).toBeUndefined();
      expect(result.world.roster.rights).toBe(rightsBefore);
      expect(result.world.medical).toBe(medicalBefore);
      expect(eventTypes(result)).toEqual([
        'RosterDesignationTransitioned',
        'ProposalCommitted',
        'DecisionReceiptRecorded',
      ]);
    },
  );

  it.each([
    ['pup', 'pup_to_reserve'],
    ['nfi', 'nfi_to_reserve'],
  ] as const)(
    'moves Active/%s to the matching reserve list at final reduction',
    (designation, action) => {
      const r = designationRunner(designation);
      const old = currentMembership(r);
      const result = okResult(commitTransition(r, action));
      const next = currentMembership(r);

      expect(next).toMatchObject({ status: 'reserve', designation });
      expect(old.id).not.toBe(next.id);
      expect(
        result.world.roster.memberships.find((row) => row.id === old.id)
          ?.effectiveUntil,
      ).toBe('2026-08-29');
      expect(next.effectiveFrom).toBe('2026-08-30');
    },
  );

  it('clears the international offseason exemption at final reduction', () => {
    const r = designationRunner('international_exempt');
    okResult(commitTransition(r, 'international_exempt_clear'));
    expect(currentMembership(r)).toMatchObject({ status: 'active' });
    expect(currentMembership(r).designation).toBeUndefined();
  });
  it.each([
    ['pup', 'pup_reserve_to_active'],
    ['nfi', 'nfi_reserve_to_active'],
  ] as const)(
    'activates Reserve/%s only after the club has completed four regular-season games',
    (designation, action) => {
      const r = designationRunner(
        designation,
        '2026-10-10',
        undefined,
        true,
        'reserve',
        4,
      );
      const beginPractice =
        designation === 'pup'
          ? 'pup_reserve_begin_practice'
          : 'nfi_reserve_begin_practice';
      okResult(commitTransition(r, beginPractice));
      okResult(r.run({ type: 'AdvanceDays', days: 1 }));
      const rightsBefore = r.kernel.world.roster.rights;
      const medicalBefore = r.kernel.world.medical;

      okResult(commitTransition(r, action));

      expect(currentMembership(r)).toMatchObject({ status: 'active' });
      expect(currentMembership(r).designation).toBeUndefined();
      expect(r.kernel.world.roster.rights).toBe(rightsBefore);
      expect(r.kernel.world.medical).toBe(medicalBefore);
    },
  );

  it.each([
    ['pup', 'pup_reserve_begin_practice'],
    ['nfi', 'nfi_reserve_begin_practice'],
  ] as const)(
    'opens the 21-day Reserve/%s practice window only after game two',
    (designation, action) => {
      const r = designationRunner(
        designation,
        '2026-09-25',
        undefined,
        true,
        'reserve',
        2,
      );
      const before = currentMembership(r);
      okResult(commitTransition(r, action));
      const after = currentMembership(r);
      expect(after).toMatchObject({
        status: 'reserve',
        designation,
        effectiveFrom: '2026-09-25',
      });
      expect(after.id).not.toBe(before.id);
    },
  );

  it('rejects opening the Reserve/PUP practice window before game two without mutation', () => {
    const r = designationRunner(
      'pup',
      '2026-09-18',
      undefined,
      true,
      'reserve',
      1,
    );
    submitTransition(r, 'pup_reserve_begin_practice');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);
    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('two completed');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('rejects Reserve/PUP activation before four completed club games without mutation', () => {
    const r = designationRunner(
      'pup',
      '2026-10-01',
      undefined,
      true,
      'reserve',
      3,
    );
    submitTransition(r, 'pup_reserve_to_active');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('four completed');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('rejects Reserve/PUP activation when no practice window has been opened', () => {
    const r = designationRunner(
      'pup',
      '2026-10-10',
      undefined,
      true,
      'reserve',
      4,
    );
    submitTransition(r, 'pup_reserve_to_active');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('practice window');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('rejects reopening an already-open Reserve/PUP practice window', () => {
    const r = designationRunner(
      'pup',
      '2026-10-01',
      undefined,
      true,
      'reserve',
      4,
    );
    okResult(commitTransition(r, 'pup_reserve_begin_practice'));
    okResult(r.run({ type: 'AdvanceDays', days: 1 }));
    submitTransition(r, 'pup_reserve_begin_practice');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('already open');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('rejects Reserve/PUP activation after its opened 21-day practice window expires', () => {
    const r = designationRunner(
      'pup',
      '2026-10-01',
      undefined,
      true,
      'reserve',
      4,
    );
    okResult(commitTransition(r, 'pup_reserve_begin_practice'));
    okResult(r.run({ type: 'AdvanceDays', days: 21 }));
    submitTransition(r, 'pup_reserve_to_active');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('expired');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it.each([
    ['pup', 'pup_to_reserve'],
    ['nfi', 'nfi_to_reserve'],
    ['international_exempt', 'international_exempt_clear'],
  ] as const)(
    'rejects %s final-reduction action before August 30 without mutation',
    (designation, action) => {
      const r = designationRunner(designation, '2026-08-29');
      submitTransition(r, action as TransitionAction);
      const before = snapshotOf(r.kernel);
      const result = executeLatestTransition(r);

      expect(codeOf(result)).toBe('INVALID_PAYLOAD');
      expect(messageOf(result)).toContain('2026-08-30');
      expect(snapshotOf(r.kernel)).toEqual(before);
    },
  );

  it('rejects the command when the ruleset omits designation-transition policy', () => {
    const r = designationRunner('pup', '2026-08-20', undefined, false);
    submitTransition(r, 'pup_clear_to_active');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain(
      'no roster designation transition policy',
    );
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('rejects the wrong action for the current designation without mutation', () => {
    const r = designationRunner('nfi');
    submitTransition(r, 'pup_to_reserve');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('nfi');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('rejects reserve placement when reserve capacity is full', () => {
    const r = designationRunner('pup', '2026-08-30', 0);
    submitTransition(r, 'pup_to_reserve');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toContain('reserve capacity');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('refuses a second transition for a membership that began today', () => {
    const r = designationRunner('pup');
    okResult(commitTransition(r, 'pup_to_reserve'));
    submitTransition(r, 'pup_clear_to_active');
    const beforeSecond = snapshotOf(r.kernel);
    const second = executeLatestTransition(r);

    expect(codeOf(second)).toBe('INVALID_PAYLOAD');
    expect(messageOf(second)).toContain('began today');
    expect(snapshotOf(r.kernel)).toEqual(beforeSecond);
  });

  it('honors an exact protected roster-designation constraint', () => {
    const r = designationRunner('pup');
    okResult(
      r.run({
        type: 'CreateProtectedConstraint',
        organizationId: NF.org,
        actingPersonId: NF.owner,
        subject: { playerId: TARGET },
        prohibitedChange: {
          kind: 'roster_designation',
          action: 'pup_to_reserve',
        },
        amendableByPersonIds: [NF.owner],
      }),
    );
    submitTransition(r, 'pup_to_reserve');
    const before = snapshotOf(r.kernel);
    const result = executeLatestTransition(r);

    expect(codeOf(result)).toBe('PROTECTED_CONSTRAINT');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });
});
