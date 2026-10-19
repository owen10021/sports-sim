import {
  NavigationMemory,
  navigationKey,
} from '../navigation/navigationMemory';

export interface WarRoomState {
  readonly query: string;
  readonly positionFilter: string;
  readonly tierFocus: number | null;
  readonly comparisonPlayerIds: readonly string[];
  readonly boardAnchorPlayerId: string | null;
  readonly activeTradeOrganizationId: string | null;
  readonly activeTradeAssetKeys: readonly string[];
  readonly historySeason: number | null;
}

export interface RestoredWarRoomState {
  readonly state: WarRoomState;
  readonly scrollOffset: number;
}

export const DEFAULT_WAR_ROOM_STATE: WarRoomState = {
  query: '',
  positionFilter: 'all',
  tierFocus: null,
  comparisonPlayerIds: [],
  boardAnchorPlayerId: null,
  activeTradeOrganizationId: null,
  activeTradeAssetKeys: [],
  historySeason: null,
};

const decodeStringArray = (value: unknown): readonly string[] => {
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) &&
      parsed.every((item) => typeof item === 'string')
      ? [...new Set(parsed)]
      : [];
  } catch {
    return [];
  }
};

const finiteTier = (value: unknown): number | null => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1)
    return null;
  return value;
};

const finiteSeason = (value: unknown): number | null => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1900)
    return null;
  return value;
};

export function toggleWarRoomComparison(
  state: WarRoomState,
  playerId: string,
): WarRoomState {
  if (state.comparisonPlayerIds.includes(playerId)) {
    return {
      ...state,
      comparisonPlayerIds: state.comparisonPlayerIds.filter(
        (id) => id !== playerId,
      ),
    };
  }
  return {
    ...state,
    comparisonPlayerIds: [...state.comparisonPlayerIds, playerId].slice(-2),
  };
}

export function reconcileWarRoomState(
  state: WarRoomState,
  availableProspectIds: readonly string[],
): WarRoomState {
  const available = new Set(availableProspectIds);
  return {
    ...state,
    comparisonPlayerIds: state.comparisonPlayerIds.filter((id) =>
      available.has(id),
    ),
    boardAnchorPlayerId:
      state.boardAnchorPlayerId !== null &&
      available.has(state.boardAnchorPlayerId)
        ? state.boardAnchorPlayerId
        : null,
  };
}

export function saveWarRoomState(
  memory: NavigationMemory,
  organizationId: string,
  state: WarRoomState,
  scrollOffset: number,
): void {
  memory.save(navigationKey('war-room', organizationId), {
    filters: {
      query: state.query,
      positionFilter: state.positionFilter,
      tierFocus: state.tierFocus ?? 0,
      comparisonPlayerIds: JSON.stringify(state.comparisonPlayerIds),
      boardAnchorPlayerId: state.boardAnchorPlayerId ?? '',
      activeTradeOrganizationId: state.activeTradeOrganizationId ?? '',
      activeTradeAssetKeys: JSON.stringify(state.activeTradeAssetKeys),
      historySeason: state.historySeason ?? 0,
    },
    sort: '',
    tab: 'draft',
    scrollOffset,
  });
}

export function restoreWarRoomState(
  memory: NavigationMemory,
  organizationId: string,
): RestoredWarRoomState | null {
  const restored = memory.restore(navigationKey('war-room', organizationId));
  if (restored === null) return null;
  const filters = restored.filters;
  const anchor = filters.boardAnchorPlayerId;
  const tradeOrg = filters.activeTradeOrganizationId;
  return {
    state: {
      query: typeof filters.query === 'string' ? filters.query : '',
      positionFilter:
        typeof filters.positionFilter === 'string'
          ? filters.positionFilter
          : 'all',
      tierFocus: finiteTier(filters.tierFocus),
      comparisonPlayerIds: decodeStringArray(filters.comparisonPlayerIds).slice(
        0,
        2,
      ),
      boardAnchorPlayerId:
        typeof anchor === 'string' && anchor.length > 0 ? anchor : null,
      activeTradeOrganizationId:
        typeof tradeOrg === 'string' && tradeOrg.length > 0 ? tradeOrg : null,
      activeTradeAssetKeys: decodeStringArray(filters.activeTradeAssetKeys),
      historySeason: finiteSeason(filters.historySeason),
    },
    scrollOffset: restored.scrollOffset,
  };
}
