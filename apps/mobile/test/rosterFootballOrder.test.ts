import { describe, expect, it } from 'vitest';
import { entityId, type PackageFRosterRow } from '@sport-sim/sim-core';
import {
  DEFAULT_ROSTER_STATE,
  filterRosterRows,
  sortRosterPositions,
} from '../src/team/rosterController';

const makeRow = (id: string, role: string, ageYears = 25): PackageFRosterRow =>
  ({
    playerId: entityId(id),
    name: id,
    primaryRole: role,
    roleTags: [role],
    ageYears,
    rosterStatus: 'active',
    contract: null,
    availability: 'full',
    staffViews: { currentCount: 0, authorCount: 0, conflictingTopicCount: 0 },
    attention: [],
  }) as PackageFRosterRow;

describe('roster football ordering', () => {
  it('orders available position filters in conventional football order', () => {
    expect(
      sortRosterPositions([
        'CB',
        'DL',
        'K',
        'LB',
        'OL',
        'P',
        'QB',
        'RB',
        'WR',
        'TE',
      ]),
    ).toEqual(['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'K', 'P']);
  });

  it('uses the same football order when sorting the roster by position', () => {
    const rows = [
      makeRow('corner', 'CB'),
      makeRow('quarterback', 'QB'),
      makeRow('receiver', 'WR'),
      makeRow('running-back', 'RB'),
    ];
    expect(
      filterRosterRows(rows, { ...DEFAULT_ROSTER_STATE, sort: 'role' }).map(
        (row) => row.primaryRole,
      ),
    ).toEqual(['QB', 'RB', 'WR', 'CB']);
  });

  it('sorts by age from youngest to oldest', () => {
    const rows = [
      makeRow('mid', 'QB', 29),
      makeRow('young', 'RB', 22),
      makeRow('veteran', 'WR', 35),
    ];
    expect(
      filterRosterRows(rows, { ...DEFAULT_ROSTER_STATE, sort: 'age' }).map(
        (row) => row.ageYears,
      ),
    ).toEqual([22, 29, 35]);
  });
});
