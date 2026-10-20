import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NavigationMemory } from '../src/navigation/navigationMemory';
import {
  DEFAULT_LEAGUE_STATE,
  reconcileLeagueState,
  restoreLeagueState,
  saveLeagueState,
  type LeagueState,
} from '../src/league/leagueController';

const state = (overrides: Partial<LeagueState> = {}): LeagueState => ({
  ...DEFAULT_LEAGUE_STATE,
  ...overrides,
});

describe('Package F League navigation context', () => {
  it('round-trips season, team and person context exactly', () => {
    const memory = new NavigationMemory();
    const saved = state({
      season: 2027,
      organizationId: 'org-northfield',
      personId: 'person-nf-scout',
      transactionOffset: 50,
      activeDestination: 'history',
    });
    saveLeagueState(memory, 'league', saved, 640);
    expect(restoreLeagueState(memory, 'league')).toEqual({
      state: saved,
      scrollOffset: 640,
    });
  });

  it('invalidates only a team or person that no longer exists', () => {
    const current = state({
      season: 2027,
      organizationId: 'org-northfield',
      personId: 'person-nf-scout',
      transactionOffset: 25,
    });
    expect(
      reconcileLeagueState(current, {
        organizationIds: ['org-southport'],
        personIds: ['person-nf-gm'],
        seasons: [2027, 2028],
      }),
    ).toEqual({
      ...current,
      organizationId: null,
      personId: null,
    });
  });

  it('drops a stale season without disturbing list/paging context', () => {
    const current = state({
      season: 2022,
      organizationId: 'org-northfield',
      transactionOffset: 75,
      activeDestination: 'transactions',
    });
    const next = reconcileLeagueState(current, {
      organizationIds: ['org-northfield'],
      personIds: [],
      seasons: [2027],
    });
    expect(next.season).toBeNull();
    expect(next.organizationId).toBe('org-northfield');
    expect(next.transactionOffset).toBe(75);
    expect(next.activeDestination).toBe('transactions');
  });

  it('normalizes negative transaction offsets to zero on restore', () => {
    const memory = new NavigationMemory();
    memory.save('league\u001fleague', {
      filters: {
        season: 2027,
        organizationId: '',
        personId: '',
        transactionOffset: -20,
      },
      sort: '',
      tab: 'transactions',
      scrollOffset: 0,
    });
    expect(restoreLeagueState(memory, 'league')?.state.transactionOffset).toBe(
      0,
    );
  });
});

const MOBILE = join(process.cwd(), 'apps', 'mobile');
const leagueRoute = (...parts: string[]) =>
  join(MOBILE, 'app', '(tabs)', 'league', ...parts);

describe('Package F Staff and League product surface', () => {
  it('ships every promised staff and league destination', () => {
    const paths = [
      join(MOBILE, 'app', '(tabs)', 'front-office', 'staff.tsx'),
      join(MOBILE, 'app', '(tabs)', 'front-office', 'organization.tsx'),
      leagueRoute('index.tsx'),
      leagueRoute('standings.tsx'),
      leagueRoute('schedule.tsx'),
      leagueRoute('scores.tsx'),
      leagueRoute('leaders.tsx'),
      leagueRoute('teams.tsx'),
      leagueRoute('people.tsx'),
      leagueRoute('transactions.tsx'),
      leagueRoute('records.tsx'),
      leagueRoute('history.tsx'),
      leagueRoute('team', '[organizationId].tsx'),
      leagueRoute('person', '[personId].tsx'),
      leagueRoute('season', '[season].tsx'),
    ];
    for (const path of paths) expect(existsSync(path), path).toBe(true);
  });

  it('exposes the nine stable League destinations from persistent navigation', () => {
    const source = readFileSync(
      join(MOBILE, 'src', 'league', 'LeagueAreaNav.tsx'),
      'utf8',
    );
    expect(source).toContain('PRIMARY_AREAS');
    expect(source).toContain('SECONDARY_AREAS');
    for (const label of [
      'Standings',
      'Schedule',
      'Scores',
      'Leaders',
      'Teams',
      'People',
      'Transactions',
      'Records',
      'History',
    ]) {
      expect(source).toContain(label);
    }
  });

  it('keeps unsupported leaders honest and sources People from the visible staff room', () => {
    const leaders = readFileSync(leagueRoute('leaders.tsx'), 'utf8');
    const people = readFileSync(leagueRoute('people.tsx'), 'utf8');
    expect(leaders).toMatch(
      /unavailable|not.*available|aren't.*available|not.*recorded|not.*supported/i,
    );
    expect(people).toContain('product.staffRoom()');
    expect(`${leaders}\n${people}`).not.toMatch(
      /generated|estimated leader|projected leader/i,
    );
  });

  it('keeps chronology labels explicit on transaction and season history routes', () => {
    const transactions = readFileSync(leagueRoute('transactions.tsx'), 'utf8');
    const history = readFileSync(leagueRoute('season', '[season].tsx'), 'utf8');
    expect(transactions).toMatch(/page|newer|older|date/i);
    expect(history).toMatch(/season|recorded|date/i);
  });
});
