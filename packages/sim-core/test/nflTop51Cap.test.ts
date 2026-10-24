import { describe, expect, it } from 'vitest';
import {
  MoneyError,
  NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS,
  SYNTHETIC_PACKAGE_C_RULESET,
  capCommitmentBreakdownAt,
  capPositionAt,
  capPositionForSeasonAt,
  entityId,
  moneyAmount,
  recordId,
  requireTransactionRules,
  type ContractAgreement,
  type ContractTermination,
  type FootballWorld,
  type OrganizationCapAdjustment,
  type PlayerLeagueEntry,
  type PlayerRecord,
  type TransactionRulesV1,
} from '../src/index';
import { newPackageCKernel } from './support/packageCHarness';

const ORG = entityId('org-northfield');
const BASE_TX = requireTransactionRules(SYNTHETIC_PACKAGE_C_RULESET);
const MINIMUMS = NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS;
const TX: TransactionRulesV1 = {
  ...BASE_TX,
  seasonRules: BASE_TX.seasonRules.map((season) =>
    season.season === 2026
      ? { ...season, salaryCap: moneyAmount(301_200_000) }
      : season,
  ),
  contracts: {
    ...BASE_TX.contracts,
    capAccounting: {
      version: 'nfl_2026_signing_bonus_v1',
      postJune1DesignationLimit: 2,
      preseason: {
        offseasonTopContractCount: 51,
        regularSeasonStart: '2026-09-09',
        minimumBaseSalaryByCreditedSeasons: MINIMUMS,
      },
    },
  },
};

type Row = {
  readonly id: string;
  readonly base: number;
  readonly roster?: number;
  readonly signingBonus?: number;
  readonly creditedSeasons?: number;
  readonly leagueEntry?: PlayerLeagueEntry;
};

const agreement = (row: Row): ContractAgreement => ({
  id: recordId(`agreement-${row.id}`),
  playerId: entityId(`player-${row.id}`),
  organizationId: ORG,
  terms: {
    startSeason: 2026,
    signingBonus: moneyAmount(row.signingBonus ?? 0),
    years: [
      {
        season: 2026,
        baseSalary: moneyAmount(row.base),
        rosterBonus: moneyAmount(row.roster ?? 0),
        guaranteedBase: moneyAmount(0),
      },
    ],
  },
  signedAt: '2026-03-11',
  sourceOfferId: null,
  sourceProposalId: null,
  supersedesAgreementId: null,
  status: 'active',
});

const player = (row: Row): PlayerRecord => ({
  personId: entityId(`player-${row.id}`),
  birthDate: '2000-01-01',
  primaryRole: 'test-role',
  roleTags: [],
  capabilities: [],
  ...(row.creditedSeasons === undefined
    ? {}
    : { creditedSeasons: row.creditedSeasons }),
  ...(row.leagueEntry === undefined ? {} : { leagueEntry: row.leagueEntry }),
});

const world = (
  rows: readonly Row[],
  capAdjustments?: readonly OrganizationCapAdjustment[],
): FootballWorld => {
  const base = newPackageCKernel().world;
  return {
    ...base,
    contracts: {
      agreements: rows.map(agreement),
      terminations: [],
      ...(capAdjustments === undefined ? {} : { capAdjustments }),
    },
    roster: { ...base.roster, players: rows.map(player) },
  };
};

const tops = (count: number, base = 10_000_000): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `top-${String(index + 1).padStart(2, '0')}`,
    base,
  }));

const minimumFor = (creditedSeasons: number): number => {
  const tier = MINIMUMS.find(
    (candidate) =>
      creditedSeasons >= candidate.minCreditedSeasons &&
      (candidate.maxCreditedSeasons === null ||
        creditedSeasons <= candidate.maxCreditedSeasons),
  );
  if (tier === undefined) throw new Error('missing test minimum tier');
  return tier.amount;
};

describe('2026 offseason Top-51 cap accounting', () => {
  it('requires an explicit club cap-adjustment ledger even when the correct statement is empty', () => {
    const missingLedger = world(tops(51));
    expect('capAdjustments' in missingLedger.contracts).toBe(false);
    expect(() => capPositionAt(missingLedger, TX, ORG, '2026-08-05')).toThrow(
      /explicit.*cap adjustments|cap adjustments.*explicit/i,
    );
    expect(() =>
      capPositionForSeasonAt(missingLedger, TX, ORG, '2026-08-05', 2027),
    ).toThrow(/explicit.*cap adjustments|cap adjustments.*explicit/i);

    const explicitEmpty = world(tops(51), []);
    expect(capPositionAt(explicitEmpty, TX, ORG, '2026-08-05').cap).toBe(
      301_200_000,
    );
  });
  it('handles 50/51/52 contracts and ranks a one-unit 51st/52nd boundary deterministically', () => {
    const top50 = tops(50, 3_000_000);
    const veteran: Row = {
      id: 'boundary-veteran',
      base: 1_800_001,
      creditedSeasons: 7,
      leagueEntry: { kind: 'other', entrySeason: 2018 },
    };
    const udfa: Row = {
      id: 'boundary-udfa',
      base: 1_800_000,
      creditedSeasons: 0,
      leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
    };

    const fifty = capCommitmentBreakdownAt(world(top50), TX, ORG, '2026-08-05');
    expect(fifty.agreements).toHaveLength(50);
    expect(fifty.agreements.every((row) => row.includedInTopContracts)).toBe(
      true,
    );

    const fiftyOne = capCommitmentBreakdownAt(
      world([...top50, veteran]),
      TX,
      ORG,
      '2026-08-05',
    );
    expect(fiftyOne.agreements).toHaveLength(51);
    expect(fiftyOne.agreements.every((row) => row.includedInTopContracts)).toBe(
      true,
    );

    const rows = [...top50, veteran, udfa];
    const fiftyTwo = capCommitmentBreakdownAt(
      world(rows),
      TX,
      ORG,
      '2026-08-05',
    );
    const veteranBreakdown = fiftyTwo.agreements.find(
      (row) => row.agreementId === 'agreement-boundary-veteran',
    )!;
    const udfaBreakdown = fiftyTwo.agreements.find(
      (row) => row.agreementId === 'agreement-boundary-udfa',
    )!;
    expect(veteranBreakdown.includedInTopContracts).toBe(true);
    expect(udfaBreakdown.includedInTopContracts).toBe(false);
    expect(udfaBreakdown.paragraph5Threshold).toBe(885_000);
    expect(udfaBreakdown.countedParagraph5).toBe(915_000);
    expect(fiftyTwo.contractCommitted).toBe(152_715_001);

    expect(
      capCommitmentBreakdownAt(
        world([...rows].reverse()),
        TX,
        ORG,
        '2026-08-05',
      ),
    ).toEqual(fiftyTwo);
  });

  it('breaks an exact 51st/52nd charge tie by agreement id, not input order', () => {
    const veteran: Row = {
      id: 'aaa-boundary-veteran',
      base: 1_800_000,
      creditedSeasons: 7,
      leagueEntry: { kind: 'other', entrySeason: 2018 },
    };
    const udfa: Row = {
      id: 'zzz-boundary-udfa',
      base: 1_800_000,
      creditedSeasons: 0,
      leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
    };
    const rows = [...tops(50, 3_000_000), udfa, veteran];
    const result = capCommitmentBreakdownAt(world(rows), TX, ORG, '2026-08-05');
    const veteranBreakdown = result.agreements.find(
      (row) => row.agreementId === 'agreement-aaa-boundary-veteran',
    )!;
    const udfaBreakdown = result.agreements.find(
      (row) => row.agreementId === 'agreement-zzz-boundary-udfa',
    )!;
    expect(veteranBreakdown.rank).toBe(51);
    expect(veteranBreakdown.includedInTopContracts).toBe(true);
    expect(udfaBreakdown.rank).toBe(52);
    expect(udfaBreakdown.includedInTopContracts).toBe(false);
    expect(
      capCommitmentBreakdownAt(
        world([...rows].reverse()),
        TX,
        ORG,
        '2026-08-05',
      ),
    ).toEqual(result);
  });

  it('counts signing-bonus proration and roster bonus even when Paragraph 5 salary is excluded', () => {
    const low: Row = {
      id: 'outside-bonus',
      base: 885_000,
      roster: 50_000,
      signingBonus: 100_000,
      creditedSeasons: 0,
      leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
    };
    const result = capCommitmentBreakdownAt(
      world([...tops(51), low]),
      TX,
      ORG,
      '2026-08-05',
    );
    const outside = result.agreements.find(
      (row) => row.agreementId === 'agreement-outside-bonus',
    )!;
    expect(outside.includedInTopContracts).toBe(false);
    expect(outside.countedParagraph5).toBe(0);
    expect(outside.signingBonusProration).toBe(100_000);
    expect(outside.rosterBonus).toBe(50_000);
    expect(outside.committed).toBe(150_000);
  });

  it('uses the applicable credited-season minimum for outside-Top-51 non-UDFA contracts', () => {
    const credited = [0, 1, 2, 3, 4, 7] as const;
    const outside = credited.map((creditedSeasons) => ({
      id: `credited-${creditedSeasons}`,
      base: minimumFor(creditedSeasons) * 2 + 1,
      creditedSeasons,
      leagueEntry: {
        kind: 'drafted' as const,
        draftSeason: creditedSeasons === 0 ? 2026 : 2026 - creditedSeasons,
        round: 4,
      },
    }));
    const result = capCommitmentBreakdownAt(
      world([...tops(51), ...outside]),
      TX,
      ORG,
      '2026-08-05',
    );
    for (const row of outside) {
      const item = result.agreements.find(
        (candidate) => candidate.agreementId === `agreement-${row.id}`,
      )!;
      expect(item.includedInTopContracts).toBe(false);
      expect(item.paragraph5Threshold).toBe(
        minimumFor(row.creditedSeasons) * 2,
      );
      expect(item.countedParagraph5).toBe(1);
    }
  });

  it('fails closed when an excluded contract lacks public service/origin facts', () => {
    const missing: Row = { id: 'missing-public-facts', base: 900_000 };
    expect(() =>
      capCommitmentBreakdownAt(
        world([...tops(51), missing]),
        TX,
        ORG,
        '2026-08-05',
      ),
    ).toThrow(MoneyError);
  });

  it('applies club adjustments to cap space without changing contract ranking', () => {
    const rows = [
      ...tops(50, 3_000_000),
      {
        id: 'adjustment-boundary',
        base: 1_000_000,
        creditedSeasons: 0,
        leagueEntry: { kind: 'undrafted' as const, entrySeason: 2026 },
      },
    ];
    const adjustments: OrganizationCapAdjustment[] = [
      {
        id: recordId('adj-credit'),
        organizationId: ORG,
        season: 2026,
        direction: 'credit',
        amount: moneyAmount(1_250_000),
        reason: 'carryover',
        sourceRecordId: recordId('source-credit'),
      },
      {
        id: recordId('adj-debit'),
        organizationId: ORG,
        season: 2026,
        direction: 'debit',
        amount: moneyAmount(250_000),
        reason: 'adjustment',
        sourceRecordId: recordId('source-debit'),
      },
    ];
    const plain = capCommitmentBreakdownAt(world(rows), TX, ORG, '2026-08-05');
    const adjustedWorld = world(rows, adjustments);
    const adjusted = capCommitmentBreakdownAt(
      adjustedWorld,
      TX,
      ORG,
      '2026-08-05',
    );
    expect(adjusted).toEqual(plain);
    expect(capPositionAt(adjustedWorld, TX, ORG, '2026-08-05').cap).toBe(
      302_200_000,
    );
  });

  it('uses offseason accounting through Sept. 8 and full contract charges on Sept. 9', () => {
    const low: Row = {
      id: 'date-boundary',
      base: 885_000,
      creditedSeasons: 0,
      leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
    };
    const w = world([...tops(51), low]);
    const aug5 = capCommitmentBreakdownAt(w, TX, ORG, '2026-08-05');
    const sep8 = capCommitmentBreakdownAt(w, TX, ORG, '2026-09-08');
    const sep9 = capCommitmentBreakdownAt(w, TX, ORG, '2026-09-09');
    expect(aug5.regime).toBe('offseason_top_51');
    expect(sep8).toEqual({ ...aug5, logicalDate: '2026-09-08' });
    expect(sep9.regime).toBe('regular_season');
    expect(sep9.contractCommitted - sep8.contractCommitted).toBe(885_000);
  });

  it('conserves every represented contract component and refuses non-production policy calls', () => {
    const rows = [
      ...tops(51),
      {
        id: 'conservation',
        base: 900_000,
        roster: 12_345,
        signingBonus: 54_321,
        creditedSeasons: 0,
        leagueEntry: { kind: 'undrafted' as const, entrySeason: 2026 },
      },
    ];
    const result = capCommitmentBreakdownAt(world(rows), TX, ORG, '2026-08-05');
    for (const item of result.agreements) {
      expect(item.countedParagraph5 + item.excludedParagraph5).toBe(
        item.baseSalary,
      );
      expect(item.countedNonParagraph5).toBe(
        item.rosterBonus + item.signingBonusProration,
      );
      expect(item.committed).toBe(
        item.countedParagraph5 + item.countedNonParagraph5,
      );
    }
    expect(result.contractCommitted).toBe(
      result.agreements.reduce((sum, item) => sum + item.committed, 0),
    );

    const plainWorld = world(rows, []);
    const deadCap = {
      id: recordId('termination-cap-test'),
      agreementId: recordId('agreement-old-cap-test'),
      organizationId: ORG,
      playerId: entityId('player-old-cap-test'),
      terminatedAt: '2026-07-01',
      reason: 'release',
      deadCapBySeason: [{ season: 2026, amount: moneyAmount(12_345) }],
      guaranteedCashDue: moneyAmount(0),
    } satisfies ContractTermination;
    const withDeadCap: FootballWorld = {
      ...plainWorld,
      contracts: {
        ...plainWorld.contracts,
        terminations: [deadCap],
      },
    };
    const withDeadBreakdown = capCommitmentBreakdownAt(
      withDeadCap,
      TX,
      ORG,
      '2026-08-05',
    );
    expect(withDeadBreakdown.deadCapCommitted).toBe(12_345);
    expect(withDeadBreakdown.committed).toBe(
      withDeadBreakdown.contractCommitted + 12_345,
    );
    expect(capPositionAt(withDeadCap, TX, ORG, '2026-08-05').committed).toBe(
      withDeadBreakdown.committed,
    );

    expect(() =>
      capPositionAt(world(rows), BASE_TX, ORG, '2026-08-05'),
    ).toThrow(MoneyError);
  });
});

describe('post-June-1 designation cap timing', () => {
  it('keeps ordinary accelerated dead cap through June 1 and applies designated relief on June 2', () => {
    const base = world([], []);
    const endedAgreement: ContractAgreement = {
      ...agreement({ id: 'designated', base: 1_000_000 }),
      status: 'terminated',
      terms: {
        startSeason: 2026,
        signingBonus: moneyAmount(300_000),
        years: [2026, 2027, 2028].map((season) => ({
          season,
          baseSalary: moneyAmount(1_000_000),
          rosterBonus: moneyAmount(0),
          guaranteedBase: moneyAmount(0),
        })),
      },
    };
    const termination: ContractTermination = {
      id: recordId('termination-designated'),
      agreementId: endedAgreement.id,
      organizationId: ORG,
      playerId: endedAgreement.playerId,
      terminatedAt: '2026-05-31',
      reason: 'release',
      capTreatment: 'post_june_1_designated',
      deadCapBySeason: [
        { season: 2026, amount: moneyAmount(100_000) },
        { season: 2027, amount: moneyAmount(200_000) },
      ],
      guaranteedCashDue: moneyAmount(0),
    };
    const designatedWorld: FootballWorld = {
      ...base,
      contracts: {
        ...base.contracts,
        agreements: [endedAgreement],
        terminations: [termination],
      },
      roster: {
        ...base.roster,
        players: [player({ id: 'designated', base: 1_000_000 })],
      },
    };

    expect(
      capCommitmentBreakdownAt(designatedWorld, TX, ORG, '2026-06-01')
        .deadCapCommitted,
    ).toBe(300_000);
    expect(
      capCommitmentBreakdownAt(designatedWorld, TX, ORG, '2026-06-02')
        .deadCapCommitted,
    ).toBe(100_000);
  });
});
