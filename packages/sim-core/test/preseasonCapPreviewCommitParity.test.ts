import { describe, expect, it } from 'vitest';
import {
  NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS,
  SYNTHETIC_PACKAGE_C_RULESET,
  applyTradePackage,
  assignedContractTerms,
  capPositionForSeasonAt,
  claimCapDeltasAt,
  entityId,
  fitProblem,
  moneyAmount,
  offerCapDeltasAt,
  previewAcquisitionImpact,
  recordId,
  requireTransactionRules,
  type ContractAgreement,
  type ContractOfferRecord,
  type FootballWorld,
  type OrganizationCapAdjustment,
  type PlayerLeagueEntry,
  type PlayerRecord,
  type TradePackageV1,
  type TransactionRulesV1,
} from '../src/index';
import { newPackageCKernel } from './support/packageCHarness';

const TODAY = '2026-08-05';
const ORG = entityId('org-northfield');
const OTHER = entityId('org-southport');
const BASE_TX = requireTransactionRules(SYNTHETIC_PACKAGE_C_RULESET);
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
        minimumBaseSalaryByCreditedSeasons:
          NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS,
      },
    },
  },
};

type Row = {
  readonly id: string;
  readonly organizationId?: typeof ORG | typeof OTHER;
  readonly base: number;
  readonly creditedSeasons?: number;
  readonly leagueEntry?: PlayerLeagueEntry;
};

const agreement = (row: Row): ContractAgreement => ({
  id: recordId(`agreement-${row.id}`),
  playerId: entityId(`player-${row.id}`),
  organizationId: row.organizationId ?? ORG,
  terms: {
    startSeason: 2026,
    signingBonus: moneyAmount(0),
    years: [
      {
        season: 2026,
        baseSalary: moneyAmount(row.base),
        rosterBonus: moneyAmount(0),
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

const top50 = (): Row[] =>
  Array.from({ length: 50 }, (_, index) => ({
    id: `top-${String(index + 1).padStart(2, '0')}`,
    base: 3_000_000,
  }));

const boundary: Row = {
  id: 'boundary-udfa',
  base: 1_000_000,
  creditedSeasons: 0,
  leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
};

const incoming: Row = {
  id: 'incoming',
  organizationId: OTHER,
  base: 2_000_000,
  creditedSeasons: 0,
  leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
};

const buildWorld = (includeIncomingContract = false): FootballWorld => {
  const base = newPackageCKernel().world;
  const rows = [
    ...top50(),
    boundary,
    ...(includeIncomingContract ? [incoming] : []),
  ];
  const incomingAgreement = agreement(incoming);
  return {
    ...base,
    simDate: TODAY,
    contracts: {
      agreements: rows.map(agreement),
      terminations: [],
      capAdjustments: [],
    },
    roster: {
      ...base.roster,
      players: rows.map(player),
      rights: includeIncomingContract
        ? [
            {
              id: recordId('right-incoming'),
              playerId: incomingAgreement.playerId,
              holderOrganizationId: OTHER,
              kind: 'contract',
              sourceRecordId: incomingAgreement.id,
              effectiveFrom: '2026-03-11',
              effectiveUntil: null,
            },
          ]
        : [],
      memberships: includeIncomingContract
        ? [
            {
              id: recordId('membership-incoming'),
              playerId: incomingAgreement.playerId,
              organizationId: OTHER,
              status: 'active',
              effectiveFrom: '2026-03-11',
              effectiveUntil: null,
              sourceRecordId: incomingAgreement.id,
            },
          ]
        : [],
      waivers: [],
      waiverClaims: [],
    },
  };
};

const currentCommitted = (world: FootballWorld): number =>
  capPositionForSeasonAt(world, TX, ORG, TODAY, 2026).committed;

const expectedBoundaryDelta = 1_115_000;

describe('production preview and commit cap parity at the Top-51 boundary', () => {
  it('signing preview equals the committed post-state when a contract displaces #51', () => {
    const world = buildWorld();
    const newPlayer: Row = {
      id: 'signing',
      base: 2_000_000,
      creditedSeasons: 0,
      leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
    };
    const withPlayer: FootballWorld = {
      ...world,
      roster: {
        ...world.roster,
        players: [...world.roster.players, player(newPlayer)],
      },
    };
    const offer: ContractOfferRecord = {
      id: recordId('offer-signing'),
      revision: 1,
      organizationId: ORG,
      playerId: entityId('player-signing'),
      agentPersonId: null,
      submittedBy: entityId('person-gm-signing'),
      organizationProposalId: recordId('proposal-signing'),
      terms: agreement(newPlayer).terms,
      roleCommitment: 'depth',
      targetRosterStatus: 'active',
      extension: false,
      contingencyGroupId: null,
      priority: 1,
      submittedAt: TODAY,
      expiresAt: null,
      status: 'communicated',
      supersedesRevision: null,
      reservationId: null,
      communicated: [],
    };
    const preview = offerCapDeltasAt(withPlayer, TX, [offer]);
    expect(preview).toEqual([{ season: 2026, delta: expectedBoundaryDelta }]);

    const committedAgreement: ContractAgreement = {
      ...agreement(newPlayer),
      id: recordId('agreement-signing-committed'),
      sourceOfferId: offer.id,
      sourceProposalId: offer.organizationProposalId,
    };
    const after: FootballWorld = {
      ...withPlayer,
      contracts: {
        ...withPlayer.contracts,
        agreements: [...withPlayer.contracts.agreements, committedAgreement],
      },
    };
    expect(currentCommitted(after) - currentCommitted(withPlayer)).toBe(
      expectedBoundaryDelta,
    );
  });

  it('waiver-claim preview equals the awarded post-state at the same boundary', () => {
    const world = buildWorld(true);
    const waived = world.contracts.agreements.find(
      (item) => item.id === 'agreement-incoming',
    )!;
    const assumedId = recordId('agreement-waiver-award');
    const preview = claimCapDeltasAt(world, TX, ORG, waived, assumedId);
    expect(preview).toContainEqual({
      season: 2026,
      delta: expectedBoundaryDelta,
    });

    const assumed: ContractAgreement = {
      id: assumedId,
      playerId: waived.playerId,
      organizationId: ORG,
      terms: assignedContractTerms(TX.contracts, waived.terms, 2026),
      signedAt: waived.signedAt,
      sourceOfferId: null,
      sourceProposalId: null,
      supersedesAgreementId: waived.id,
      status: 'active',
    };
    const after: FootballWorld = {
      ...world,
      contracts: {
        ...world.contracts,
        agreements: [...world.contracts.agreements, assumed],
      },
    };
    expect(currentCommitted(after) - currentCommitted(world)).toBe(
      expectedBoundaryDelta,
    );
  });

  it('trade preview equals applyTradePackage post-state when incoming salary displaces #51', () => {
    const world = buildWorld(true);
    const pkg: TradePackageV1 = {
      organizationAId: OTHER,
      organizationBId: ORG,
      assetsFromA: [
        {
          kind: 'player_rights',
          playerId: entityId('player-incoming'),
          rightsId: recordId('right-incoming'),
        },
      ],
      assetsFromB: [],
      validity: { expiresAt: null },
      contingencies: {},
    };
    const preview = previewAcquisitionImpact(world, TX, pkg, TODAY, ORG);
    expect(preview.capDeltaBySeason).toContainEqual({
      season: 2026,
      delta: expectedBoundaryDelta,
    });

    const after = applyTradePackage(world, TX, pkg, TODAY);
    expect(currentCommitted(after) - currentCommitted(world)).toBe(
      expectedBoundaryDelta,
    );
  });

  it.each(['2026-08-05', '2026-09-09'])(
    'treats exact cap as legal and one unit over as illegal on %s',
    (date) => {
      const newPlayer: Row = {
        id: `limit-signing-${date}`,
        base: 2_000_000,
        creditedSeasons: 0,
        leagueEntry: { kind: 'undrafted', entrySeason: 2026 },
      };
      const baseWorld = buildWorld();
      const world: FootballWorld = {
        ...baseWorld,
        simDate: date,
        roster: {
          ...baseWorld.roster,
          players: [...baseWorld.roster.players, player(newPlayer)],
        },
      };
      const offer: ContractOfferRecord = {
        id: recordId(`offer-limit-${date}`),
        revision: 1,
        organizationId: ORG,
        playerId: entityId(`player-${newPlayer.id}`),
        agentPersonId: null,
        submittedBy: entityId('person-gm-limit'),
        organizationProposalId: recordId(`proposal-limit-${date}`),
        terms: agreement(newPlayer).terms,
        roleCommitment: 'depth',
        targetRosterStatus: 'active',
        extension: false,
        contingencyGroupId: null,
        priority: 1,
        submittedAt: date,
        expiresAt: null,
        status: 'communicated',
        supersedesRevision: null,
        reservationId: null,
        communicated: [],
      };
      const virtualAgreement: ContractAgreement = {
        ...agreement(newPlayer),
        id: offer.id,
        sourceOfferId: offer.id,
        sourceProposalId: offer.organizationProposalId,
      };
      const after: FootballWorld = {
        ...world,
        contracts: {
          ...world.contracts,
          agreements: [...world.contracts.agreements, virtualAgreement],
        },
      };
      const committedAfter = capPositionForSeasonAt(
        after,
        TX,
        ORG,
        date,
        2026,
      ).committed;
      const debit = 301_200_000 - committedAfter;
      expect(debit).toBeGreaterThanOrEqual(1);

      const adjusted = (extraDebit: number): FootballWorld => {
        const adjustment: OrganizationCapAdjustment = {
          id: recordId(`cap-limit-${date}-${extraDebit}`),
          organizationId: ORG,
          season: 2026,
          direction: 'debit',
          amount: moneyAmount(debit + extraDebit),
          reason: 'test exact-cap boundary',
          sourceRecordId: recordId(`cap-limit-source-${date}-${extraDebit}`),
        };
        return {
          ...world,
          contracts: { ...world.contracts, capAdjustments: [adjustment] },
        };
      };

      expect(fitProblem(adjusted(0), TX, [], offer)).toBeNull();
      expect(fitProblem(adjusted(1), TX, [], offer)).toMatch(
        /cap: season 2026/,
      );
    },
  );
});
