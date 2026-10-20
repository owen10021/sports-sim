import type { PackageFRosterRow } from '@sport-sim/sim-core';
import {
  NavigationMemory,
  navigationKey,
} from '../navigation/navigationMemory';

export type RosterSort = 'role' | 'name' | 'age' | 'status' | 'contract';
export type RosterStatusFilter = 'all' | PackageFRosterRow['rosterStatus'];

export interface RosterState {
  readonly query: string;
  readonly positionFilter: string;
  readonly statusFilter: RosterStatusFilter;
  readonly sort: RosterSort;
  readonly comparisonIds: readonly string[];
  readonly anchorPlayerId: string | null;
}

export interface RestoredRosterState {
  readonly state: RosterState;
  readonly scrollOffset: number;
}

export const DEFAULT_ROSTER_STATE: RosterState = {
  query: '',
  positionFilter: 'all',
  statusFilter: 'all',
  sort: 'role',
  comparisonIds: [],
  anchorPlayerId: null,
};

const STATUS_ORDER: readonly PackageFRosterRow['rosterStatus'][] = [
  'active',
  'reserve',
  'practice_squad',
];

const compareText = (left: string, right: string): number =>
  left.localeCompare(right, 'en', { sensitivity: 'base' });

const FOOTBALL_ROLE_ORDER = [
  ['QB', 'quarterback'],
  ['RB', 'running_back', 'halfback', 'tailback'],
  ['FB', 'fullback'],
  ['WR', 'wide_receiver'],
  ['TE', 'tight_end'],
  ['LT', 'left_tackle'],
  ['LG', 'left_guard'],
  ['C', 'center'],
  ['RG', 'right_guard'],
  ['RT', 'right_tackle'],
  ['OL', 'offensive_line'],
  ['EDGE', 'edge'],
  ['DE', 'defensive_end'],
  ['DT', 'defensive_tackle'],
  ['DL', 'defensive_line'],
  ['LB', 'linebacker'],
  ['CB', 'cornerback'],
  ['S', 'safety'],
  ['DB', 'defensive_back'],
  ['K', 'kicker'],
  ['P', 'punter'],
  ['LS', 'long_snapper'],
] as const;

const normalizeRole = (role: string): string =>
  role.trim().replace(/[ -]+/g, '_').toLocaleLowerCase('en-US');

const ROLE_RANK = new Map<string, number>();
FOOTBALL_ROLE_ORDER.forEach((aliases, index) =>
  aliases.forEach((alias) => ROLE_RANK.set(normalizeRole(alias), index)),
);

const roleRank = (role: string): number =>
  ROLE_RANK.get(normalizeRole(role)) ?? Number.MAX_SAFE_INTEGER;

const compareRole = (left: string, right: string): number =>
  roleRank(left) - roleRank(right) || compareText(left, right);

export const sortRosterPositions = (positions: readonly string[]): string[] =>
  positions.slice().sort(compareRole);

const contractEnd = (row: PackageFRosterRow): number =>
  row.contract?.finalSeason ?? Number.MAX_SAFE_INTEGER;

export function filterRosterRows(
  rows: readonly PackageFRosterRow[],
  state: RosterState,
): readonly PackageFRosterRow[] {
  const query = state.query.trim().toLocaleLowerCase('en-US');
  return rows
    .filter((row) => {
      if (
        state.positionFilter !== 'all' &&
        row.primaryRole !== state.positionFilter
      )
        return false;
      if (
        state.statusFilter !== 'all' &&
        row.rosterStatus !== state.statusFilter
      )
        return false;
      if (query.length === 0) return true;
      return [row.name, row.primaryRole, ...row.roleTags]
        .join(' ')
        .toLocaleLowerCase('en-US')
        .includes(query);
    })
    .slice()
    .sort((left, right) => {
      let ordered = 0;
      switch (state.sort) {
        case 'name':
          ordered = compareText(left.name, right.name);
          break;
        case 'age':
          ordered = left.ageYears - right.ageYears;
          break;
        case 'status':
          ordered =
            STATUS_ORDER.indexOf(left.rosterStatus) -
            STATUS_ORDER.indexOf(right.rosterStatus);
          break;
        case 'contract':
          ordered = contractEnd(left) - contractEnd(right);
          break;
        case 'role':
          ordered = compareRole(left.primaryRole, right.primaryRole);
          break;
      }
      return (
        ordered ||
        compareText(left.name, right.name) ||
        compareText(left.playerId, right.playerId)
      );
    });
}

export function toggleRosterComparison(
  state: RosterState,
  playerId: string,
): RosterState {
  if (state.comparisonIds.includes(playerId)) {
    return {
      ...state,
      comparisonIds: state.comparisonIds.filter((id) => id !== playerId),
    };
  }
  return {
    ...state,
    comparisonIds: [...state.comparisonIds, playerId].slice(-2),
  };
}

export function reconcileRosterState(
  state: RosterState,
  rows: readonly PackageFRosterRow[],
): RosterState {
  const ids = new Set<string>(rows.map((row) => row.playerId));
  return {
    ...state,
    comparisonIds: state.comparisonIds.filter((id) => ids.has(id)),
    anchorPlayerId:
      state.anchorPlayerId !== null && ids.has(state.anchorPlayerId)
        ? state.anchorPlayerId
        : null,
  };
}

const encodeIds = (ids: readonly string[]): string => JSON.stringify(ids);
const decodeIds = (value: unknown): readonly string[] => {
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) && parsed.every((id) => typeof id === 'string')
      ? parsed.slice(0, 2)
      : [];
  } catch {
    return [];
  }
};

const isSort = (value: string): value is RosterSort =>
  ['role', 'name', 'age', 'status', 'contract'].includes(value);

const isStatusFilter = (value: unknown): value is RosterStatusFilter =>
  value === 'all' ||
  value === 'active' ||
  value === 'reserve' ||
  value === 'practice_squad';

export function saveRosterState(
  memory: NavigationMemory,
  organizationId: string,
  state: RosterState,
  scrollOffset: number,
): void {
  memory.save(navigationKey('roster', organizationId), {
    filters: {
      query: state.query,
      positionFilter: state.positionFilter,
      statusFilter: state.statusFilter,
      comparisonIds: encodeIds(state.comparisonIds),
      anchorPlayerId: state.anchorPlayerId ?? '',
    },
    sort: state.sort,
    tab: 'roster',
    scrollOffset,
  });
}

export function restoreRosterState(
  memory: NavigationMemory,
  organizationId: string,
): RestoredRosterState | null {
  const restored = memory.restore(navigationKey('roster', organizationId));
  if (restored === null) return null;
  const positionFilter = restored.filters.positionFilter;
  const statusFilter = restored.filters.statusFilter;
  const anchor = restored.filters.anchorPlayerId;
  return {
    state: {
      query:
        typeof restored.filters.query === 'string'
          ? restored.filters.query
          : '',
      positionFilter:
        typeof positionFilter === 'string' ? positionFilter : 'all',
      statusFilter: isStatusFilter(statusFilter) ? statusFilter : 'all',
      sort: isSort(restored.sort) ? restored.sort : 'role',
      comparisonIds: decodeIds(restored.filters.comparisonIds),
      anchorPlayerId:
        typeof anchor === 'string' && anchor.length > 0 ? anchor : null,
    },
    scrollOffset: restored.scrollOffset,
  };
}

export const teamNavigationMemory = new NavigationMemory();
