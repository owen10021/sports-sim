import {
  NavigationMemory,
  navigationKey,
} from '../navigation/navigationMemory';

export type LeagueDestination =
  | 'overview'
  | 'standings'
  | 'schedule'
  | 'scores'
  | 'leaders'
  | 'teams'
  | 'people'
  | 'transactions'
  | 'records'
  | 'history';

export interface LeagueState {
  readonly season: number | null;
  readonly organizationId: string | null;
  readonly personId: string | null;
  readonly transactionOffset: number;
  readonly activeDestination: LeagueDestination;
}

export interface LeagueContextInventory {
  readonly organizationIds: readonly string[];
  readonly personIds: readonly string[];
  readonly seasons: readonly number[];
}

export interface RestoredLeagueState {
  readonly state: LeagueState;
  readonly scrollOffset: number;
}

export const DEFAULT_LEAGUE_STATE: LeagueState = {
  season: null,
  organizationId: null,
  personId: null,
  transactionOffset: 0,
  activeDestination: 'overview',
};

const DESTINATIONS: readonly LeagueDestination[] = [
  'overview',
  'standings',
  'schedule',
  'scores',
  'leaders',
  'teams',
  'people',
  'transactions',
  'records',
  'history',
];

const positiveSeason = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 1900
    ? value
    : null;

const nonNegativeOffset = (value: unknown): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0;

const optionalId = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : null;

const destination = (value: unknown): LeagueDestination =>
  typeof value === 'string' &&
  (DESTINATIONS as readonly string[]).includes(value)
    ? (value as LeagueDestination)
    : 'overview';

export function reconcileLeagueState(
  state: LeagueState,
  inventory: LeagueContextInventory,
): LeagueState {
  const organizationIds = new Set(inventory.organizationIds);
  const personIds = new Set(inventory.personIds);
  const seasons = new Set(inventory.seasons);
  return {
    ...state,
    season:
      state.season !== null && seasons.has(state.season) ? state.season : null,
    organizationId:
      state.organizationId !== null && organizationIds.has(state.organizationId)
        ? state.organizationId
        : null,
    personId:
      state.personId !== null && personIds.has(state.personId)
        ? state.personId
        : null,
    transactionOffset: Math.max(0, state.transactionOffset),
  };
}

export function saveLeagueState(
  memory: NavigationMemory,
  scopeId: string,
  state: LeagueState,
  scrollOffset: number,
): void {
  memory.save(navigationKey('league', scopeId), {
    filters: {
      season: state.season ?? 0,
      organizationId: state.organizationId ?? '',
      personId: state.personId ?? '',
      transactionOffset: Math.max(0, state.transactionOffset),
    },
    sort: '',
    tab: state.activeDestination,
    scrollOffset,
  });
}

export function restoreLeagueState(
  memory: NavigationMemory,
  scopeId: string,
): RestoredLeagueState | null {
  const restored = memory.restore(navigationKey('league', scopeId));
  if (restored === null) return null;
  return {
    state: {
      season: positiveSeason(restored.filters.season),
      organizationId: optionalId(restored.filters.organizationId),
      personId: optionalId(restored.filters.personId),
      transactionOffset: nonNegativeOffset(restored.filters.transactionOffset),
      activeDestination: destination(restored.tab),
    },
    scrollOffset: restored.scrollOffset,
  };
}

export const leagueNavigationMemory = new NavigationMemory();
