import { describe, expect, it } from 'vitest';
import {
  entityId,
  recordId,
  type PackageFCommandCenterView,
  type PackageFOrganizationDirectory,
  type PackageFReturningBriefing,
} from '@sport-sim/sim-core';
import {
  buildBriefingModel,
  buildCommandCenterModel,
} from '../src/screens/commandCenterModel';

const NF = entityId('org-northfield');
const SP = entityId('org-southport');
const GM = entityId('person-nf-gm');

const directory: PackageFOrganizationDirectory = {
  organizations: [
    { organizationId: NF, name: 'Northfield Ironmen', own: true },
    { organizationId: SP, name: 'Southport Gulls', own: false },
  ],
};

const meta = {
  asOf: '2027-09-12',
  worldRevision: 7,
  organizationId: NF,
  actorPersonId: GM,
  knowledgeAsOf: '2027-09-12',
};

const view = (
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

const gamePlanDue = (fixtureDate: string, home = true) =>
  ({
    id: 'game_plan_due:fixture-1',
    kind: 'game_plan_due',
    fixtureId: recordId('fixture-1'),
    fixtureDate,
    opponentOrganizationId: SP,
    home,
    actions: [],
  }) as const;

describe('Command Center model', () => {
  it('is calm and invents no work when nothing needs the GM', () => {
    const model = buildCommandCenterModel(view(), directory);
    expect(model.calm).toBe(true);
    expect(model.needsYou).toEqual([]);
    expect(model.calmMessage).toBe(
      'Nothing needs you right now. Continue when you are ready.',
    );
  });

  it('puts a due game plan first, in words, with the opponent named', () => {
    const model = buildCommandCenterModel(
      view({
        calm: false,
        needsYou: [gamePlanDue('2027-09-12')],
      }),
      directory,
    );
    expect(model.calm).toBe(false);
    expect(model.calmMessage).toBeNull();
    expect(model.needsYou).toHaveLength(1);
    const row = model.needsYou[0]!;
    expect(row.title).toBe('Game plan due against Southport Gulls');
    expect(row.status).toBe('Due today');
    expect(row.detail).toBe('Home game, Sun, Sep 12, 2027');
    expect(row.tone).toBe('accent');
  });

  it('says overdue when the game day has already passed, and away for road games', () => {
    const model = buildCommandCenterModel(
      view({ calm: false, needsYou: [gamePlanDue('2027-09-10', false)] }),
      directory,
    );
    const row = model.needsYou[0]!;
    expect(row.status).toBe('Overdue');
    expect(row.detail).toBe('Away game, Fri, Sep 10, 2027');
  });

  it('describes a proposal waiting on approval without exposing internal type names', () => {
    const model = buildCommandCenterModel(
      view({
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
      directory,
    );
    const row = model.needsYou[0]!;
    expect(row.title).toBe('Contract proposal waiting for your approval');
    expect(row.detail).toBe('Open until Sep 19');
    expect(JSON.stringify(row)).not.toContain('test_terms_v1');
  });

  it('words results as wins, losses and ties from the GM’s side', () => {
    const result = (
      gameId: string,
      result: 'win' | 'loss' | 'tie',
      own: number,
      opp: number,
    ) =>
      ({
        id: `game_result:${gameId}`,
        kind: 'game_result',
        gameId: recordId(gameId),
        fixtureId: recordId(`fixture-${gameId}`),
        playedAt: '2027-09-12',
        opponentOrganizationId: SP,
        ownScore: own,
        opponentScore: opp,
        result,
      }) as const;
    const model = buildCommandCenterModel(
      view({
        whatChanged: [
          result('g1', 'win', 24, 17),
          result('g2', 'loss', 10, 13),
          result('g3', 'tie', 20, 20),
        ],
      }),
      directory,
    );
    expect(model.whatChanged.map((r) => r.title)).toEqual([
      'Won 24-17 against Southport Gulls',
      'Lost 10-13 against Southport Gulls',
      'Tied 20-20 against Southport Gulls',
    ]);
    expect(model.whatChanged.map((r) => r.tone)).toEqual([
      'good',
      'danger',
      'neutral',
    ]);
    expect(model.whatChanged.map((r) => r.status)).toEqual([
      'Win',
      'Loss',
      'Tie',
    ]);
  });

  it('lists what is next and around the league using public facts only', () => {
    const model = buildCommandCenterModel(
      view({
        whatsNext: [
          {
            id: 'fixture:f2',
            kind: 'fixture',
            fixtureId: recordId('f2'),
            fixtureDate: '2027-09-19',
            opponentOrganizationId: SP,
            home: false,
          },
          {
            id: 'proposal_deadline:p1',
            kind: 'proposal_deadline',
            proposalId: recordId('p1'),
            state: 'awaiting_approval',
            expiresAt: '2027-09-25',
            lastLiveDay: '2027-09-24',
          },
        ],
        aroundLeague: [
          {
            id: 'league_result:g9',
            kind: 'league_result',
            gameId: recordId('g9'),
            playedAt: '2027-09-12',
            homeOrganizationId: SP,
            awayOrganizationId: NF,
            homeScore: 31,
            awayScore: 14,
          },
        ],
      }),
      directory,
    );
    expect(model.whatsNext.map((r) => r.title)).toEqual([
      'At Southport Gulls',
      'Proposal deadline',
    ]);
    expect(model.whatsNext[0]!.detail).toBe('Sun, Sep 19, 2027');
    expect(model.whatsNext[1]!.detail).toBe(
      'Last day to act: Fri, Sep 24, 2027',
    );
    expect(model.aroundLeague[0]!.title).toBe(
      'Southport Gulls 31, Northfield Ironmen 14',
    );
    expect(model.aroundLeague[0]!.detail).toBe('Final, Sep 12');
  });

  it('never shows a raw id: unknown clubs get a neutral name', () => {
    const model = buildCommandCenterModel(
      view({
        calm: false,
        needsYou: [
          {
            ...gamePlanDue('2027-09-12'),
            opponentOrganizationId: entityId('org-mystery'),
          },
        ],
      }),
      { organizations: [] },
    );
    const shown = model.needsYou
      .flatMap((row) => [row.title, row.detail, row.status])
      .join(' ');
    expect(shown).not.toMatch(/org-|fixture-|person-/);
    expect(model.needsYou[0]!.title).toBe(
      'Game plan due against an unknown club',
    );
  });

  it('gives every row a stable id that is not shown to the player', () => {
    const model = buildCommandCenterModel(
      view({ calm: false, needsYou: [gamePlanDue('2027-09-12')] }),
      directory,
    );
    expect(model.needsYou[0]!.id).toBe('game_plan_due:fixture-1');
  });
});

describe('returning briefing model', () => {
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
      blockingIds: ['fixture:f2'],
    },
    ...over,
  });

  it('answers where the save stands: date, last result, decisions and next stop', () => {
    const model = buildBriefingModel(
      briefing({
        lastResult: {
          id: 'game_result:g1',
          kind: 'game_result',
          gameId: recordId('g1'),
          fixtureId: recordId('f1'),
          playedAt: '2027-09-05',
          opponentOrganizationId: SP,
          ownScore: 24,
          opponentScore: 17,
          result: 'win',
        },
      }),
      directory,
    );
    expect(model.title).toBe('Where things stand');
    expect(model.rows.map((r) => [r.label, r.value])).toEqual([
      ['Today', 'Sunday, September 12, 2027'],
      ['Last result', 'Won 24-17 against Southport Gulls'],
      ['Waiting on you', 'Nothing'],
      ['Next stop', 'Game day, Sep 19'],
    ]);
  });

  it('counts decisions waiting and says so plainly', () => {
    const model = buildBriefingModel(
      briefing({
        decisionsWaiting: [gamePlanDue('2027-09-12')],
        nextBoundary: {
          kind: 'decision',
          targetDate: '2027-09-12',
          maxAdvanceDays: 0,
          blockingIds: ['game_plan_due:fixture-1'],
        },
      }),
      directory,
    );
    const rows = Object.fromEntries(model.rows.map((r) => [r.label, r.value]));
    expect(rows['Waiting on you']).toBe('1 decision');
    expect(rows['Next stop']).toBe('A decision is waiting');
    expect(rows['Last result']).toBe('No games played yet');
  });

  it('pluralizes decisions', () => {
    const two = [gamePlanDue('2027-09-12'), gamePlanDue('2027-09-12', false)];
    const model = buildBriefingModel(
      briefing({ decisionsWaiting: two }),
      directory,
    );
    expect(model.rows.find((r) => r.label === 'Waiting on you')!.value).toBe(
      '2 decisions',
    );
  });
});
