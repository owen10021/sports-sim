import { describe, expect, it } from 'vitest';
import {
  advanceGameCast,
  backgroundGameCast,
  createGameCastState,
  driveNumberForPlay,
  setGameCastSpeed,
  skipGameCast,
} from '../src/game/gameCastController';
import {
  formatDownDistance,
  formatGameClock,
} from '../src/game/postgamePresenter';

describe('Package F GameCast controller', () => {
  it('reveals an already-resolved ledger without changing frame identity', () => {
    const start = createGameCastState(4, 'full');
    const next = advanceGameCast(start, 4);
    expect(start).toEqual({ index: 0, playing: true, speed: 1, mode: 'full' });
    expect(next).toEqual({ ...start, index: 1 });
  });

  it('changes presentation speed without changing position or mode', () => {
    const state = createGameCastState(8, 'condensed');
    expect(setGameCastSpeed(state, 2)).toEqual({ ...state, speed: 2 });
    expect(setGameCastSpeed(state, 0.5)).toEqual({ ...state, speed: 0.5 });
  });

  it('skip only reveals the terminal frame and never creates another result', () => {
    const state = { ...createGameCastState(12, 'full'), index: 4 };
    expect(skipGameCast(state, 12)).toEqual({
      ...state,
      index: 11,
      playing: false,
    });
  });

  it('backgrounding pauses presentation at the exact same frame', () => {
    const state = { ...createGameCastState(6, 'condensed'), index: 3 };
    expect(backgroundGameCast(state)).toEqual({ ...state, playing: false });
  });

  it('handles an empty presentation without inventing a frame', () => {
    expect(createGameCastState(0, 'full')).toEqual({
      index: -1,
      playing: false,
      speed: 1,
      mode: 'full',
    });
  });
});

describe('Package F football presentation labels', () => {
  it('formats clock and down-distance without inventing football state', () => {
    expect(formatGameClock(125)).toBe('2:05');
    expect(formatGameClock(-4)).toBe('0:00');
    expect(formatDownDistance(1, 10)).toBe('1st & 10');
    expect(formatDownDistance(4, 2)).toBe('4th & 2');
  });
});

describe('Package F retained drive context', () => {
  it('derives drive ordinal from full retained possession order only', () => {
    const frames = [
      { playId: 'p1', offenseOrganizationId: 'a' },
      { playId: 'p2', offenseOrganizationId: 'a' },
      { playId: 'p3', offenseOrganizationId: 'b' },
      { playId: 'p4', offenseOrganizationId: 'a' },
    ];
    expect(driveNumberForPlay(frames, 'p1')).toBe(1);
    expect(driveNumberForPlay(frames, 'p3')).toBe(2);
    expect(driveNumberForPlay(frames, 'p4')).toBe(3);
    expect(driveNumberForPlay(frames, 'missing')).toBeNull();
  });
});
