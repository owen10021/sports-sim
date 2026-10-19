import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  gamePresentationDestination,
  shouldOfferGameResolution,
} from '../src/game/gameDayController';

const MOBILE = join(process.cwd(), 'apps', 'mobile');

describe('Package F Game Day controller', () => {
  it('routes Fast Sim straight to postgame and both GameCast modes to cast', () => {
    expect(gamePresentationDestination('fixture-a', 'fast_sim')).toBe(
      '/game/fixture-a/postgame',
    );
    expect(gamePresentationDestination('fixture-a', 'condensed')).toBe(
      '/game/fixture-a/cast',
    );
    expect(gamePresentationDestination('fixture-a', 'full')).toBe(
      '/game/fixture-a/cast',
    );
  });

  it('offers resolution only when the authoritative Game Day view allows it and no game exists', () => {
    expect(shouldOfferGameResolution(true, false)).toBe(true);
    expect(shouldOfferGameResolution(false, false)).toBe(false);
    expect(shouldOfferGameResolution(true, true)).toBe(false);
  });

  it('keeps game resolution out of presentation controllers', () => {
    for (const path of [
      join(MOBILE, 'src', 'game', 'gameDayController.ts'),
      join(MOBILE, 'src', 'game', 'gameCastController.ts'),
    ]) {
      expect(readFileSync(path, 'utf8')).not.toContain('ResolveScheduledGame');
    }
  });

  it('has exactly one ProductSession submission site for ResolveScheduledGame', () => {
    const source = readFileSync(
      join(MOBILE, 'src', 'product', 'ProductSession.ts'),
      'utf8',
    );
    expect(source.match(/type: 'ResolveScheduledGame'/g) ?? []).toHaveLength(1);
    expect(source).toContain('resolveDueGame(fixtureId: string)');
  });
});

describe('Package F Game Day product surface', () => {
  const gameRoot = join(MOBILE, 'app', 'game', '[fixtureId]');

  it('ships Game Day, GameCast and Postgame routes', () => {
    for (const name of ['index.tsx', 'cast.tsx', 'postgame.tsx'])
      expect(readFileSync(join(gameRoot, name), 'utf8').length).toBeGreaterThan(
        100,
      );
  });

  it('allows only the Game Day route to call resolveDueGame', () => {
    const gameDay = readFileSync(join(gameRoot, 'index.tsx'), 'utf8');
    const cast = readFileSync(join(gameRoot, 'cast.tsx'), 'utf8');
    const postgame = readFileSync(join(gameRoot, 'postgame.tsx'), 'utf8');
    expect(gameDay.match(/resolveDueGame/g) ?? []).toHaveLength(1);
    expect(cast).not.toContain('resolveDueGame');
    expect(postgame).not.toContain('resolveDueGame');
    expect(cast).not.toContain('ResolveScheduledGame');
    expect(postgame).not.toContain('ResolveScheduledGame');
  });

  it('keeps the full GameCast football anchor visible', () => {
    const cast = readFileSync(join(gameRoot, 'cast.tsx'), 'utf8');
    for (const required of [
      'Score',
      'Current play',
      'Possession:',
      'Drive',
      'formatDownDistance',
      'frame.pre.yardLine',
      'Principals',
      'Game statistics',
    ])
      expect(cast).toContain(required);
  });

  it('keeps Sunday Proof sparse rather than forcing praise', () => {
    const postgame = readFileSync(join(gameRoot, 'postgame.tsx'), 'utf8');
    expect(postgame).toContain('Sunday Proof');
    expect(postgame).toContain(
      'No strong recorded organizational causal story emerged from this game.',
    );
  });
});
