import {
  NavigationMemory,
  navigationKey,
} from '../navigation/navigationMemory';

export type FrontOfficeSubTab =
  'overview' | 'trade' | 'contracts' | 'free-agency' | 'roster-moves';

export interface TradeWorkspaceDraft {
  readonly counterpartyOrganizationId: string | null;
  readonly ownAssetKeys: readonly string[];
  readonly counterpartyAssetKeys: readonly string[];
  readonly comparisonPlayerId: string | null;
  readonly expiresAt: string | null;
}

export interface FrontOfficeWorkspaceState {
  readonly activeSubTab: FrontOfficeSubTab;
  readonly trade: TradeWorkspaceDraft;
  readonly contractDraftByPlayerId: Readonly<Record<string, string>>;
  readonly selectedContractPlayerIds: readonly string[];
  readonly freeAgencyTargetIds: readonly string[];
  readonly anchorId: string | null;
}

export interface RestoredFrontOfficeWorkspace {
  readonly state: FrontOfficeWorkspaceState;
  readonly scrollOffset: number;
}

export interface TradeAssetInventory {
  readonly ownAssetKeys: readonly string[];
  readonly counterpartyAssetKeys: readonly string[];
  readonly playerIds: readonly string[];
}

const EMPTY_TRADE: TradeWorkspaceDraft = {
  counterpartyOrganizationId: null,
  ownAssetKeys: [],
  counterpartyAssetKeys: [],
  comparisonPlayerId: null,
  expiresAt: null,
};

export const DEFAULT_FRONT_OFFICE_WORKSPACE_STATE: FrontOfficeWorkspaceState = {
  activeSubTab: 'overview',
  trade: EMPTY_TRADE,
  contractDraftByPlayerId: {},
  selectedContractPlayerIds: [],
  freeAgencyTargetIds: [],
  anchorId: null,
};

const isSubTab = (value: unknown): value is FrontOfficeSubTab =>
  value === 'overview' ||
  value === 'trade' ||
  value === 'contracts' ||
  value === 'free-agency' ||
  value === 'roster-moves';

const parseStringArray = (value: unknown): readonly string[] => {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string'))
    return [];
  return [...new Set(value)];
};

const parseStringRecord = (
  value: unknown,
): Readonly<Record<string, string>> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return {};
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value))
    if (typeof item === 'string') out[key] = item;
  return out;
};

const decode = (value: unknown): FrontOfficeWorkspaceState => {
  if (typeof value !== 'string') return DEFAULT_FRONT_OFFICE_WORKSPACE_STATE;
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    const tradeRaw =
      typeof parsed.trade === 'object' && parsed.trade !== null
        ? (parsed.trade as Record<string, unknown>)
        : {};
    return {
      activeSubTab: isSubTab(parsed.activeSubTab)
        ? parsed.activeSubTab
        : 'overview',
      trade: {
        counterpartyOrganizationId:
          typeof tradeRaw.counterpartyOrganizationId === 'string'
            ? tradeRaw.counterpartyOrganizationId
            : null,
        ownAssetKeys: parseStringArray(tradeRaw.ownAssetKeys),
        counterpartyAssetKeys: parseStringArray(tradeRaw.counterpartyAssetKeys),
        comparisonPlayerId:
          typeof tradeRaw.comparisonPlayerId === 'string'
            ? tradeRaw.comparisonPlayerId
            : null,
        expiresAt:
          typeof tradeRaw.expiresAt === 'string' ? tradeRaw.expiresAt : null,
      },
      contractDraftByPlayerId: parseStringRecord(
        parsed.contractDraftByPlayerId,
      ),
      selectedContractPlayerIds: parseStringArray(
        parsed.selectedContractPlayerIds,
      ),
      freeAgencyTargetIds: parseStringArray(parsed.freeAgencyTargetIds),
      anchorId: typeof parsed.anchorId === 'string' ? parsed.anchorId : null,
    };
  } catch {
    return DEFAULT_FRONT_OFFICE_WORKSPACE_STATE;
  }
};

export function saveFrontOfficeWorkspace(
  memory: NavigationMemory,
  organizationId: string,
  state: FrontOfficeWorkspaceState,
  scrollOffset: number,
): void {
  memory.save(navigationKey('front-office', organizationId), {
    filters: { workspace: JSON.stringify(state) },
    sort: '',
    tab: state.activeSubTab,
    scrollOffset,
  });
}

export function restoreFrontOfficeWorkspace(
  memory: NavigationMemory,
  organizationId: string,
): RestoredFrontOfficeWorkspace | null {
  const restored = memory.restore(
    navigationKey('front-office', organizationId),
  );
  if (restored === null) return null;
  return {
    state: decode(restored.filters.workspace),
    scrollOffset: restored.scrollOffset,
  };
}

export function reconcileTradeAssets(
  state: FrontOfficeWorkspaceState,
  inventory: TradeAssetInventory,
): FrontOfficeWorkspaceState {
  const own = new Set(inventory.ownAssetKeys);
  const other = new Set(inventory.counterpartyAssetKeys);
  const players = new Set(inventory.playerIds);
  return {
    ...state,
    trade: {
      ...state.trade,
      ownAssetKeys: state.trade.ownAssetKeys.filter((key) => own.has(key)),
      counterpartyAssetKeys: state.trade.counterpartyAssetKeys.filter((key) =>
        other.has(key),
      ),
      comparisonPlayerId:
        state.trade.comparisonPlayerId !== null &&
        players.has(state.trade.comparisonPlayerId)
          ? state.trade.comparisonPlayerId
          : null,
    },
  };
}

/**
 * A delegated helper may reprioritize ordinary targets, but a target explicitly protected by
 * the GM remains until the GM changes it. This is view/workspace policy only; it creates no
 * mandate, offer, withdrawal or other authoritative action.
 */
export function applyDelegatedTargetUpdate(
  currentTargetIds: readonly string[],
  proposedTargetIds: readonly string[],
  protectedTargetIds: ReadonlySet<string>,
): readonly string[] {
  const protectedCurrent = currentTargetIds.filter((id) =>
    protectedTargetIds.has(id),
  );
  return [...new Set([...protectedCurrent, ...proposedTargetIds])];
}

export const frontOfficeNavigationMemory = new NavigationMemory();
