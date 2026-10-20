import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  entityId,
  type PackageFAction,
  type PackageFRosterRow,
} from '@sport-sim/sim-core';
import { NavigationMemory } from '../src/navigation/navigationMemory';
import {
  DEFAULT_ROSTER_STATE,
  filterRosterRows,
  reconcileRosterState,
  restoreRosterState,
  saveRosterState,
  toggleRosterComparison,
  type RosterState,
} from '../src/team/rosterController';
import {
  actionVerb,
  availabilityPresentation,
  rosterRowAccessibilityLabel,
  rosterRowPresentation,
} from '../src/team/playerPresenter';

const row = (
  playerId: string,
  name: string,
  primaryRole: string,
  rosterStatus: 'active' | 'reserve' | 'practice_squad',
  ageYears: number,
  availability: PackageFRosterRow['availability'] = 'full',
): PackageFRosterRow =>
  ({
    playerId: entityId(playerId),
    name,
    primaryRole,
    roleTags: [primaryRole],
    ageYears,
    rosterStatus,
    contract: null,
    availability,
    staffViews: { currentCount: 0, authorCount: 0, conflictingTopicCount: 0 },
    attention: [],
  }) as PackageFRosterRow;

const ROWS = [
  row('player-qb-2', 'Zach North', 'QB', 'active', 29),
  row('player-qb-1', 'Adam South', 'QB', 'reserve', 24),
  row('player-wr-1', 'Mason East', 'WR', 'active', 22, 'limited'),
  row('player-te-1', 'Blake West', 'TE', 'practice_squad', 26),
] as const;

const state = (overrides: Partial<RosterState> = {}): RosterState => ({
  ...DEFAULT_ROSTER_STATE,
  ...overrides,
});

describe('Package F roster controller', () => {
  it('filters query/position/status and sorts deterministically without mutating source rows', () => {
    const before = JSON.stringify(ROWS);
    expect(
      filterRosterRows(
        ROWS,
        state({ query: 'a', positionFilter: 'QB', sort: 'age' }),
      ).map((r) => r.playerId),
    ).toEqual(['player-qb-1', 'player-qb-2']);
    expect(
      filterRosterRows(
        ROWS,
        state({ statusFilter: 'active', sort: 'name' }),
      ).map((r) => r.name),
    ).toEqual(['Mason East', 'Zach North']);
    expect(JSON.stringify(ROWS)).toBe(before);
  });

  it('round-trips exact roster context through NavigationMemory, including scroll offset', () => {
    const memory = new NavigationMemory();
    const saved = state({
      query: 'edge',
      positionFilter: 'DE',
      statusFilter: 'reserve',
      sort: 'contract',
      comparisonIds: ['player-a', 'player-b'],
      anchorPlayerId: 'player-b',
    });
    saveRosterState(memory, 'org-northfield', saved, 612);
    expect(restoreRosterState(memory, 'org-northfield')).toEqual({
      state: saved,
      scrollOffset: 612,
    });
  });

  it('keeps comparison selection stable, toggles selected players, and never holds more than two', () => {
    let current = state();
    current = toggleRosterComparison(current, 'player-a');
    current = toggleRosterComparison(current, 'player-b');
    expect(current.comparisonIds).toEqual(['player-a', 'player-b']);

    current = toggleRosterComparison(current, 'player-c');
    expect(current.comparisonIds).toEqual(['player-b', 'player-c']);

    current = toggleRosterComparison(current, 'player-b');
    expect(current.comparisonIds).toEqual(['player-c']);
  });

  it('drops only removed authoritative player ids while preserving the user workspace', () => {
    const current = state({
      query: 'qb',
      positionFilter: 'QB',
      statusFilter: 'all',
      sort: 'age',
      comparisonIds: ['player-qb-1', 'player-gone'],
      anchorPlayerId: 'player-gone',
    });
    expect(reconcileRosterState(current, ROWS)).toEqual({
      ...current,
      comparisonIds: ['player-qb-1'],
      anchorPlayerId: null,
    });
  });
});

describe('Team presentation integrity', () => {
  it('uses authority language instead of god-mode labels', () => {
    const action = (
      requiredRight: PackageFAction['requiredRight'],
    ): PackageFAction => ({
      id: `action-${requiredRight}`,
      category: 'roster',
      requiredRight,
      enabled: true,
      disabledReason: null,
    });
    expect(actionVerb(action('advise'))).toBe('Recommend');
    expect(actionVerb(action('propose'))).toBe('Propose');
    expect(actionVerb(action('execute'))).toBe('Execute');
    expect(
      [
        actionVerb(action('advise')),
        actionVerb(action('propose')),
        actionVerb(action('execute')),
      ].join(' '),
    ).not.toMatch(/set starter/i);
  });

  it('states availability in words and includes it in the spoken roster row', () => {
    expect(availabilityPresentation('limited')).toMatchObject({
      label: 'Limited',
      tone: 'warning',
    });
    const spoken = rosterRowAccessibilityLabel(ROWS[2]);
    expect(spoken).toContain('Mason East');
    expect(spoken).toContain('WR');
    expect(spoken).toContain('Limited');
  });

  it('uses compact football language and omits empty staff counters', () => {
    const presented = rosterRowPresentation(
      row(
        'player-wr-2',
        'Jordan Rivers',
        'wide_receiver',
        'active',
        25,
        'no_known_concern',
      ),
    );
    expect(presented.role).toBe('WR');
    expect(presented.status).toBe('Active');
    expect(presented.availability.label).toBe('No designation');
    expect(presented.staffSignal).toBeNull();
    expect(JSON.stringify(presented)).not.toContain('_');
    expect(presented.spoken).not.toMatch(/0 current staff views?/i);
  });

  it('keeps the long roster virtualized and exposes every stable Team destination', () => {
    const app = join(__dirname, '..', 'app', '(tabs)', 'team');
    const roster = readFileSync(join(app, 'index.tsx'), 'utf8');
    expect(roster).toContain('FlatList');
    expect(roster).not.toContain('<ScrollView');

    const teamNav = readFileSync(
      join(__dirname, '..', 'src', 'team', 'TeamAreaNav.tsx'),
      'utf8',
    );
    const combined = [
      ...['index.tsx', 'depth.tsx', 'health.tsx', 'development.tsx'].map(
        (name) => readFileSync(join(app, name), 'utf8'),
      ),
      teamNav,
    ].join('\n');
    for (const label of ['Roster', 'Depth & Roles', 'Health', 'Development'])
      expect(combined).toContain(label);
    expect(combined).not.toMatch(/Set Starter/i);
  });
});
