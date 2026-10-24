import { describe, expect, it } from 'vitest';
import {
  ManifestFormatError,
  SYNTHETIC_PACKAGE_C_RULESET,
  entityId,
  parsePackageCSubstrate,
  parseTransactionRulesV1,
  recordId,
  rosterCapacity,
  type RosterMembership,
} from '../src/index';

const rawTransactions = (): Record<string, any> =>
  JSON.parse(
    JSON.stringify(SYNTHETIC_PACKAGE_C_RULESET.rules.transactions),
  ) as Record<string, any>;

const designationRules = () => {
  const raw = rawTransactions();
  const season = raw.seasonRules.find((row: any) => row.season === 2026)!;
  season.rosterLimitWindows = [
    {
      startDate: '2026-08-01',
      endDate: '2026-08-29',
      activeRosterLimit: 90,
      reserveRosterLimit: 20,
      practiceSquadLimit: 0,
      internationalExemptCountsAgainstActive: false,
    },
    {
      startDate: '2026-08-30',
      endDate: '2026-12-31',
      activeRosterLimit: 53,
      reserveRosterLimit: 20,
      practiceSquadLimit: 16,
      internationalExemptCountsAgainstActive: true,
    },
  ];
  return raw;
};

const membership = (
  id: string,
  playerId: string,
  designation?: 'pup' | 'nfi' | 'international_exempt',
): RosterMembership => ({
  id: recordId(id),
  playerId: entityId(playerId),
  organizationId: entityId('org-designation-test'),
  status: 'active',
  ...(designation === undefined ? {} : { designation }),
  effectiveFrom: '2026-08-01',
  effectiveUntil: null,
  sourceRecordId: recordId(`source-${id}`),
});

const substrateWithDesignation = (designation: unknown) => ({
  players: [],
  rights: [],
  memberships: [
    {
      id: 'membership-1',
      playerId: 'player-1',
      organizationId: 'org-1',
      status: 'active',
      designation,
      effectiveFrom: '2026-08-05',
      effectiveUntil: null,
      sourceRecordId: 'contract-1',
    },
  ],
  contracts: [],
  agentClients: [],
  playerPreferences: [],
  evaluatorProfiles: [],
  draftClasses: [],
  draftPicks: [],
  waiverPriority: [],
});

describe('preseason roster designations', () => {
  it('keeps PUP and NFI inside the active camp limit while excluding an international exemption before final cutdown', () => {
    const tx = parseTransactionRulesV1(designationRules(), 'transactions');
    const roster = {
      memberships: [
        membership('m-active', 'player-active'),
        membership('m-pup', 'player-pup', 'pup'),
        membership('m-nfi', 'player-nfi', 'nfi'),
        membership('m-exempt', 'player-exempt', 'international_exempt'),
      ],
    } as const;

    expect(
      rosterCapacity(roster, tx, entityId('org-designation-test'), '2026-08-05')
        .active,
    ).toEqual({ count: 3, limit: 90, room: 87 });
  });

  it('starts counting a still-international-exempt player under the final-reduction window', () => {
    const tx = parseTransactionRulesV1(designationRules(), 'transactions');
    const roster = {
      memberships: [
        membership('m-active', 'player-active'),
        membership('m-exempt', 'player-exempt', 'international_exempt'),
      ],
    } as const;

    expect(
      rosterCapacity(roster, tx, entityId('org-designation-test'), '2026-08-30')
        .active,
    ).toEqual({ count: 2, limit: 53, room: 51 });
  });

  it('parses only the explicit designation vocabulary and preserves it on the seed membership', () => {
    expect(
      parsePackageCSubstrate(substrateWithDesignation('pup')).memberships[0],
    ).toMatchObject({ status: 'active', designation: 'pup' });

    expect(() =>
      parsePackageCSubstrate(substrateWithDesignation('commissioner_exempt')),
    ).toThrow(ManifestFormatError);
  });

  it('keeps legacy roster-limit windows structurally unchanged when the designation flag is omitted', () => {
    const raw = rawTransactions();
    const season = raw.seasonRules.find((row: any) => row.season === 2026)!;
    season.rosterLimitWindows = [
      {
        startDate: '2026-08-01',
        endDate: '2026-08-29',
        activeRosterLimit: 90,
        reserveRosterLimit: 20,
        practiceSquadLimit: 0,
      },
    ];
    const parsed = parseTransactionRulesV1(raw, 'transactions');
    const window = parsed.seasonRules.find((row) => row.season === 2026)!
      .rosterLimitWindows![0]!;

    expect('internationalExemptCountsAgainstActive' in window).toBe(false);
  });
});
