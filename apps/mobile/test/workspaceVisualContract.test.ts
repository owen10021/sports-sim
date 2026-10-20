import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

const TEAM_WORKSPACES = [
  'app/(tabs)/team/depth.tsx',
  'app/(tabs)/team/health.tsx',
  'app/(tabs)/team/development.tsx',
] as const;

const FRONT_OFFICE_WORKSPACES = [
  'app/(tabs)/front-office/index.tsx',
  'app/(tabs)/front-office/contracts.tsx',
  'app/(tabs)/front-office/scouting.tsx',
  'app/(tabs)/front-office/free-agency.tsx',
  'app/(tabs)/front-office/trade.tsx',
  'app/(tabs)/front-office/draft.tsx',
  'app/(tabs)/front-office/staff.tsx',
  'app/(tabs)/front-office/organization.tsx',
  'app/(tabs)/front-office/roster-moves.tsx',
] as const;

const GAME_WORKSPACES = [
  'app/game/[fixtureId]/index.tsx',
  'app/game/[fixtureId]/cast.tsx',
  'app/game/[fixtureId]/postgame.tsx',
] as const;

const LEAGUE_SHELL_WORKSPACES = [
  'app/(tabs)/league/standings.tsx',
  'app/(tabs)/league/schedule.tsx',
  'app/(tabs)/league/scores.tsx',
  'app/(tabs)/league/leaders.tsx',
  'app/(tabs)/league/teams.tsx',
  'app/(tabs)/league/people.tsx',
  'app/(tabs)/league/transactions.tsx',
  'app/(tabs)/league/records.tsx',
  'app/(tabs)/league/history.tsx',
] as const;

const FRONT_OFFICE_DETAIL_WORKSPACES = [
  'app/(tabs)/front-office/draft-history/[season].tsx',
  'app/(tabs)/front-office/prospect/[playerId].tsx',
] as const;

const LEAGUE_DETAIL_WORKSPACES = [
  'app/(tabs)/league/person/[personId].tsx',
  'app/(tabs)/league/season/[season].tsx',
  'app/(tabs)/league/team/[organizationId].tsx',
] as const;

const rejectOldDocumentGrammar = (source: string) => {
  expect(source).not.toContain('<SectionHeader');
  expect(source).not.toContain('subtitle=');
};

describe('reference-led secondary workspace grammar', () => {
  it.each(TEAM_WORKSPACES)(
    '%s stays inside the persistent Team shell',
    (path) => {
      const source = read(path);
      expect(source).toContain('TeamShellHeader');
      expect(source).not.toContain('WorkspaceHeader');
      expect(source).not.toContain('WorkspacePanel');
      rejectOldDocumentGrammar(source);
    },
  );

  it.each(FRONT_OFFICE_WORKSPACES)(
    '%s uses a football workspace header and panels',
    (path) => {
      const source = read(path);
      expect(source).toContain('WorkspaceHeader');
      expect(source).toContain('WorkspacePanel');
      rejectOldDocumentGrammar(source);
    },
  );

  it.each(GAME_WORKSPACES)(
    '%s uses game-specific scoreboard/panel grammar',
    (path) => {
      const source = read(path);
      expect(source).toContain('GameScoreboard');
      expect(source).toContain('WorkspacePanel');
      rejectOldDocumentGrammar(source);
    },
  );

  it.each(LEAGUE_SHELL_WORKSPACES)(
    '%s stays inside the persistent League shell',
    (path) => {
      const source = read(path);
      expect(source).toContain('LeagueShellHeader');
      expect(source).not.toContain('WorkspaceHeader');
      expect(source).not.toContain('WorkspacePanel');
      rejectOldDocumentGrammar(source);
    },
  );

  it.each(FRONT_OFFICE_DETAIL_WORKSPACES)(
    '%s keeps Front Office drill-down pages in workspace grammar',
    (path) => {
      const source = read(path);
      expect(source).toContain('WorkspaceHeader');
      expect(source).toContain('WorkspacePanel');
      rejectOldDocumentGrammar(source);
    },
  );

  it.each(LEAGUE_DETAIL_WORKSPACES)(
    '%s keeps League drill-down pages in League detail grammar',
    (path) => {
      const source = read(path);
      expect(source).toContain('LeagueDetailHeader');
      expect(source).not.toContain('WorkspaceHeader');
      expect(source).not.toContain('WorkspacePanel');
      rejectOldDocumentGrammar(source);
    },
  );

  it('keeps roster comparison inside personnel-board grammar', () => {
    const source = read('app/(tabs)/team/index.tsx');
    expect(source).toContain('PLAYER COMPARISON');
    expect(source).toContain('comparisonBoard');
    expect(source).toContain('<FlatList');
    expect(source).toContain('comparison === null ?');
    expect(source).not.toContain('<SectionHeader');
  });

  it('removes explanatory AI-copy from the secondary Team surfaces', () => {
    const combined = TEAM_WORKSPACES.map(read).join('\n');
    expect(combined).not.toMatch(/real authority path/i);
    expect(combined).not.toMatch(/decision boundary/i);
    expect(combined).not.toMatch(
      /does not expose hidden capability or potential/i,
    );
    expect(combined).not.toMatch(/never XP/i);
  });
});
