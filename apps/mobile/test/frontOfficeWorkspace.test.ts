import { describe, expect, it } from 'vitest';
import { NavigationMemory } from '../src/navigation/navigationMemory';
import {
  DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
  applyDelegatedTargetUpdate,
  reconcileTradeAssets,
  restoreFrontOfficeWorkspace,
  saveFrontOfficeWorkspace,
  type FrontOfficeWorkspaceState,
} from '../src/frontOffice/workspaceState';

const STATE: FrontOfficeWorkspaceState = {
  ...DEFAULT_FRONT_OFFICE_WORKSPACE_STATE,
  activeSubTab: 'trade',
  trade: {
    counterpartyOrganizationId: 'org-southport',
    ownAssetKeys: [
      'player_rights:player-nf-01:right-nf-01',
      'draft_pick:pick-nf-1',
    ],
    counterpartyAssetKeys: ['player_rights:player-sp-01:right-sp-01'],
    comparisonPlayerId: 'player-sp-01',
    expiresAt: '2027-10-20',
  },
  contractDraftByPlayerId: {
    'player-nf-03': '{"years":2}',
  },
  selectedContractPlayerIds: ['player-nf-03', 'player-nf-04'],
  freeAgencyTargetIds: ['player-fa-01', 'player-fa-02'],
  anchorId: 'player-sp-01',
};

describe('FrontOfficeWorkspaceState', () => {
  it('round-trips a live trade draft and surrounding workspace state through player detail', () => {
    const memory = new NavigationMemory();
    saveFrontOfficeWorkspace(memory, 'org-northfield', STATE, 384);
    expect(restoreFrontOfficeWorkspace(memory, 'org-northfield')).toEqual({
      state: STATE,
      scrollOffset: 384,
    });
  });

  it('invalidates only stale trade assets and never substitutes a different asset', () => {
    const reconciled = reconcileTradeAssets(STATE, {
      ownAssetKeys: [
        'draft_pick:pick-nf-1',
        'player_rights:player-nf-99:right-new',
      ],
      counterpartyAssetKeys: ['player_rights:player-sp-02:right-sp-02'],
      playerIds: ['player-nf-03'],
    });
    expect(reconciled.trade.ownAssetKeys).toEqual(['draft_pick:pick-nf-1']);
    expect(reconciled.trade.counterpartyAssetKeys).toEqual([]);
    expect(reconciled.trade.comparisonPlayerId).toBeNull();
    expect(reconciled.trade.counterpartyOrganizationId).toBe('org-southport');
    expect(reconciled.contractDraftByPlayerId).toEqual(
      STATE.contractDraftByPlayerId,
    );
  });

  it('cannot silently withdraw or replace a protected GM target during delegated triage', () => {
    expect(
      applyDelegatedTargetUpdate(
        ['player-fa-01', 'player-fa-02'],
        ['player-fa-03'],
        new Set(['player-fa-01']),
      ),
    ).toEqual(['player-fa-01', 'player-fa-03']);
  });
});
