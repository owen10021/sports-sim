import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NavigationMemory } from '../src/navigation/navigationMemory';
import {
  DEFAULT_WAR_ROOM_STATE,
  reconcileWarRoomState,
  restoreWarRoomState,
  saveWarRoomState,
  toggleWarRoomComparison,
  type WarRoomState,
} from '../src/draft/warRoomController';

const state = (overrides: Partial<WarRoomState> = {}): WarRoomState => ({
  ...DEFAULT_WAR_ROOM_STATE,
  ...overrides,
});

const MOBILE = join(__dirname, '..');
const DRAFT_ROUTE = join(MOBILE, 'app', '(tabs)', 'front-office', 'draft.tsx');

describe('Package F War Room controller', () => {
  it('round-trips prospect detail context exactly', () => {
    const memory = new NavigationMemory();
    const saved = state({
      query: 'edge',
      positionFilter: 'EDGE',
      tierFocus: 2,
      comparisonPlayerIds: ['player-pr-01', 'player-pr-02'],
      boardAnchorPlayerId: 'player-pr-02',
    });
    saveWarRoomState(memory, 'org-northfield', saved, 744);
    expect(restoreWarRoomState(memory, 'org-northfield')).toEqual({
      state: saved,
      scrollOffset: 744,
    });
  });

  it('round-trips the active trade conversation without changing the board workspace', () => {
    const memory = new NavigationMemory();
    const saved = state({
      query: 'qb',
      tierFocus: 1,
      activeTradeOrganizationId: 'org-eastbrook',
      activeTradeAssetKeys: ['draft_pick:pick-2027-r1-s4'],
    });
    saveWarRoomState(memory, 'org-northfield', saved, 220);
    expect(restoreWarRoomState(memory, 'org-northfield')?.state).toEqual(saved);
  });

  it('drops only prospects no longer available after another club drafts them', () => {
    const current = state({
      comparisonPlayerIds: ['player-pr-01', 'player-pr-02'],
      boardAnchorPlayerId: 'player-pr-01',
    });
    expect(
      reconcileWarRoomState(current, ['player-pr-02', 'player-pr-03']),
    ).toEqual({
      ...current,
      comparisonPlayerIds: ['player-pr-02'],
      boardAnchorPlayerId: null,
    });
  });

  it('preserves draft-history season context across detail round trips', () => {
    const memory = new NavigationMemory();
    const saved = state({
      historySeason: 2027,
      boardAnchorPlayerId: 'player-pr-04',
    });
    saveWarRoomState(memory, 'org-northfield', saved, 0);
    expect(
      restoreWarRoomState(memory, 'org-northfield')?.state.historySeason,
    ).toBe(2027);
  });

  it('keeps at most two comparison prospects', () => {
    let current = state();
    current = toggleWarRoomComparison(current, 'player-a');
    current = toggleWarRoomComparison(current, 'player-b');
    current = toggleWarRoomComparison(current, 'player-c');
    expect(current.comparisonPlayerIds).toEqual(['player-b', 'player-c']);
  });
});

describe('Package F War Room product surface', () => {
  it('ships scouting, draft, history and prospect routes', () => {
    for (const path of [
      join(MOBILE, 'app', '(tabs)', 'front-office', 'scouting.tsx'),
      DRAFT_ROUTE,
      join(
        MOBILE,
        'app',
        '(tabs)',
        'front-office',
        'draft-history',
        '[season].tsx',
      ),
      join(
        MOBILE,
        'app',
        '(tabs)',
        'front-office',
        'prospect',
        '[playerId].tsx',
      ),
    ]) {
      expect(existsSync(path), path).toBe(true);
    }
  });

  it('uses the real draft command path and never creates a wall-clock draft timer', () => {
    const source = readFileSync(DRAFT_ROUTE, 'utf8');
    expect(source).toContain('product.makeDraftSelection');
    expect(source).not.toMatch(/setInterval|setTimeout|Date\.now\(|countdown/i);
  });

  it('keeps accessible semantic order: clock, board, staff views, actions', () => {
    const source = readFileSync(DRAFT_ROUTE, 'utf8');
    const clock = source.indexOf('title="On the clock"');
    const board = source.indexOf('title="Board"');
    const staff = source.indexOf('title="Staff views"');
    const actions = source.indexOf('title="Actions"');
    expect(clock).toBeGreaterThan(-1);
    expect(board).toBeGreaterThan(clock);
    expect(staff).toBeGreaterThan(board);
    expect(actions).toBeGreaterThan(staff);
  });
});
