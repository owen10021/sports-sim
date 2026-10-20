import { describe, expect, it } from 'vitest';
import {
  entityId,
  recordId,
  type PackageFCommandCenterView,
  type PackageFOrganizationDirectory,
  type PackageFReturningBriefing,
  type PackageFRosterView,
  type PackageFSeasonHistoryView,
  type PackageFTradeWorkspaceView,
} from '@sport-sim/sim-core';
import {
  buildTodayFranchiseFacts,
  buildTodayModel,
} from '../src/screens/todayModel';

const NF = entityId('org-northfield');
const SP = entityId('org-southport');
const GM = entityId('person-nf-gm');
const meta = {
  asOf: '2027-09-12',
  worldRevision: 7,
  organizationId: NF,
  actorPersonId: GM,
  knowledgeAsOf: '2027-09-12',
};
const directory: PackageFOrganizationDirectory = {
  organizations: [
    { organizationId: NF, name: 'Northfield Ironmen', own: true },
    { organizationId: SP, name: 'Southport Gulls', own: false },
  ],
};
const command = (
  over: Partial<PackageFCommandCenterView> = {},
): PackageFCommandCenterView => ({
  meta,
  calm: true,
  needsYou: [],
  whatChanged: [],
  whatsNext: [],
  aroundLeague: [],
  ...over,
});
const briefing = (
  over: Partial<PackageFReturningBriefing> = {},
): PackageFReturningBriefing => ({
  meta,
  simDate: '2027-09-12',
  lastResult: null,
  decisionsWaiting: [],
  nextBoundary: {
    kind: 'fixture',
    targetDate: '2027-09-19',
    maxAdvanceDays: 7,
    blockingIds: ['fixture-2'],
  },
  ...over,
});
const roster = {
  meta,
  rows: Array.from({ length: 53 }, (_, i) => ({
    playerId: entityId(`player-${i + 1}`),
  })),
  capacity: null,
  actions: [],
} as unknown as PackageFRosterView;

const build = (
  center: PackageFCommandCenterView,
  brief = briefing(),
  dir = directory,
) =>
  buildTodayModel(center, brief, dir, roster, {
    organizationId: NF,
    dueFixtureId: null,
  });

describe('Recovery R1 Today model', () => {
  it('anchors the screen in club, date and roster truth', () => {
    const model = build(command());
    expect(model.masthead.clubName).toBe('Northfield Ironmen');
    expect(model.masthead.date).toBe('Sunday, September 12, 2027');
    expect(model.masthead.rosterCount).toBe(53);
  });

  it('derives record, cap space and draft assets from real season/front-office reads', () => {
    const seasonHistory = {
      season: 2027,
      games: [
        {
          gameId: recordId('g1'),
          playedAt: '2027-09-12',
          homeOrganizationId: NF,
          homeOrganizationName: 'Northfield Ironmen',
          awayOrganizationId: SP,
          awayOrganizationName: 'Southport Gulls',
          homeScore: 24,
          awayScore: 17,
        },
        {
          gameId: recordId('g2'),
          playedAt: '2027-09-19',
          homeOrganizationId: SP,
          homeOrganizationName: 'Southport Gulls',
          awayOrganizationId: NF,
          awayOrganizationName: 'Northfield Ironmen',
          homeScore: 21,
          awayScore: 21,
        },
      ],
      draftSelections: [],
      transactions: [],
      staffRoleEpisodes: [],
    } as PackageFSeasonHistoryView;
    const tradeWorkspace = {
      own: {
        capBySeason: [
          {
            season: 2027,
            cap: 255_000_000,
            committed: 232_500_000,
            space: 22_500_000,
          },
        ],
        picks: [
          { season: 2028, status: 'available' },
          { season: 2028, status: 'used' },
          { season: 2029, status: 'available' },
        ],
      },
    } as unknown as PackageFTradeWorkspaceView;

    expect(
      buildTodayFranchiseFacts(seasonHistory, tradeWorkspace, NF, 2027),
    ).toEqual({ record: '1-0-1', capSpace: 22_500_000, availablePicks: 2 });
  });

  it('strips development-only synthetic markers from every club name', () => {
    const syntheticDirectory: PackageFOrganizationDirectory = {
      organizations: [
        {
          organizationId: NF,
          name: 'Northfield Ironmen (synthetic)',
          own: true,
        },
        { organizationId: SP, name: 'Southport Gulls (synthetic)', own: false },
      ],
    };
    const model = buildTodayModel(
      command({
        whatsNext: [
          {
            id: 'fixture:f2',
            kind: 'fixture',
            fixtureId: recordId('f2'),
            fixtureDate: '2027-09-19',
            opponentOrganizationId: SP,
            home: true,
          },
        ],
      }),
      briefing(),
      syntheticDirectory,
      roster,
      {
        organizationId: NF,
        dueFixtureId: null,
      },
    );

    expect(model.masthead.clubName).toBe('Northfield Ironmen');
    expect(model.onDeck[0]?.title).toBe('vs Southport Gulls');
    expect(JSON.stringify(model)).not.toContain('(synthetic)');
  });

  it('puts a real proposal on the desk without internal type names', () => {
    const model = build(
      command({
        calm: false,
        needsYou: [
          {
            id: 'approval_required:p1',
            kind: 'approval_required',
            proposalId: recordId('p1'),
            revision: 2,
            category: 'contract',
            termsType: 'test_terms_v1',
            expiresAt: '2027-09-20',
            actions: [],
          },
        ],
      }),
    );
    expect(model.primarySituation.kind).toBe('decision');
    expect(model.primarySituation.title).toBe('Contract approval');
    expect(JSON.stringify(model)).not.toContain('test_terms_v1');
  });

  it('puts game day first when the authoritative boundary is due now', () => {
    const model = buildTodayModel(command(), briefing(), directory, roster, {
      organizationId: NF,
      dueFixtureId: 'fixture-1',
      dueOpponentOrganizationId: SP,
      dueHome: true,
    });
    expect(model.primarySituation.kind).toBe('game');
    expect(model.primarySituation.title).toBe('Game day: Southport Gulls');
    expect(model.primarySituation.route).toBe('/game/fixture-1');
  });

  it('uses a recent result as the lead when nothing needs action', () => {
    const model = build(
      command({
        whatChanged: [
          {
            id: 'game_result:g1',
            kind: 'game_result',
            gameId: recordId('g1'),
            fixtureId: recordId('f1'),
            playedAt: '2027-09-12',
            opponentOrganizationId: SP,
            ownScore: 24,
            opponentScore: 17,
            result: 'win',
          },
        ],
      }),
    );
    expect(model.primarySituation.kind).toBe('result');
    expect(model.primarySituation.title).toBe('Beat Southport Gulls, 24-17');
  });

  it('keeps league pulse public and names unknown clubs neutrally', () => {
    const model = build(
      command({
        aroundLeague: [
          {
            id: 'league_result:g9',
            kind: 'league_result',
            gameId: recordId('g9'),
            playedAt: '2027-09-12',
            homeOrganizationId: entityId('org-mystery'),
            awayOrganizationId: SP,
            homeScore: 20,
            awayScore: 17,
          },
        ],
      }),
      briefing(),
      {
        organizations: directory.organizations.filter(
          (o) => o.organizationId !== entityId('org-mystery'),
        ),
      },
    );
    expect(model.leaguePulse[0]?.title).toBe(
      'Unknown club 20, Southport Gulls 17',
    );
    expect(JSON.stringify(model)).not.toContain('org-mystery');
  });

  it('does not call distant fixtures game week', () => {
    const model = build(
      command({
        whatsNext: [
          {
            id: 'fixture:future',
            kind: 'fixture',
            fixtureId: recordId('future'),
            fixtureDate: '2027-09-12',
            opponentOrganizationId: SP,
            home: true,
          },
        ],
      }),
      briefing({ simDate: '2027-02-15' }),
    );
    expect(model.scheduleHeading).toBe('Next games');
  });

  it('calls it game week when the next fixture is within seven days', () => {
    const model = build(
      command({
        whatsNext: [
          {
            id: 'fixture:soon',
            kind: 'fixture',
            fixtureId: recordId('soon'),
            fixtureDate: '2027-09-12',
            opponentOrganizationId: SP,
            home: true,
          },
        ],
      }),
      briefing({ simDate: '2027-09-06' }),
    );
    expect(model.scheduleHeading).toBe('Game week');
  });

  it('does not manufacture urgency on a quiet first day', () => {
    const model = build(command());
    expect(model.quietState).toBe(true);
    expect(model.primarySituation.kind).toBe('quiet');
    expect(model.primarySituation.title).toBe('All caught up');
    expect(model.primarySituation.status).toBe('Front office clear');
    expect(model.primarySituation.detail).toBe('No decisions waiting');
    const text = JSON.stringify(model).toLowerCase();
    expect(text).not.toMatch(
      /owner demand|rumor|controversy|injury crisis|deadline today/,
    );
  });
});
