import { describe, expect, it } from 'vitest';
import {
  buildPackageFPostgameView,
  canonicalString,
  fingerprintWorld,
  resolveScheduledGameChange,
  selectCondensedGameCastFrames,
  type PackageFGameCastFrame,
  type PackageFViewer,
} from '../src/index';
import { E_FIXTURE_1, NF } from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';

const VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};

const resolvedWorld = () =>
  resolveScheduledGameChange(selectionWorld(), RULESET, E_FIXTURE_1).nextWorld;

const isScoring = (frame: PackageFGameCastFrame): boolean =>
  frame.homeScore !== frame.pre.homeScore ||
  frame.awayScore !== frame.pre.awayScore;

const isLateHighLeverage = (frame: PackageFGameCastFrame): boolean =>
  frame.pre.period >= 4 &&
  frame.pre.clockSecondsRemaining <= 300 &&
  Math.abs(frame.pre.homeScore - frame.pre.awayScore) <= 8;

const isRequiredCondensedFrame = (frame: PackageFGameCastFrame): boolean =>
  isScoring(frame) ||
  frame.turnover !== null ||
  frame.pre.down === 4 ||
  frame.terminal ||
  isLateHighLeverage(frame);

describe('Package F postgame and GameCast projections', () => {
  it('composes Fast Sim, safe decision facts and one ordered GameCast ledger', () => {
    const world = resolvedWorld();
    const game = world.football.games[0]!;
    const view = buildPackageFPostgameView(world, VIEWER, game.id);

    expect(view.fastSim.gameId).toBe(game.id);
    expect(view.fastSim.homeScore).toBe(game.homeScore);
    expect(view.fastSim.awayScore).toBe(game.awayScore);
    expect(view.gameCast.frames.map((frame) => frame.playId)).toEqual(
      game.playIds,
    );
    expect(view.gameCast.fullPlayCount).toBe(game.playIds.length);
    expect(JSON.stringify(view)).not.toMatch(/rngDraw|traceHash|capabilit/i);
  }, 15_000);

  it('selects a deterministic ordered condensed subset with every required high-signal snap', () => {
    const world = resolvedWorld();
    const game = world.football.games[0]!;
    const frames = buildPackageFPostgameView(world, VIEWER, game.id).gameCast
      .frames;
    const first = selectCondensedGameCastFrames(frames);
    const second = selectCondensedGameCastFrames(frames);

    expect(canonicalString(first)).toBe(canonicalString(second));
    expect(first.length).toBeLessThanOrEqual(frames.length);
    expect(new Set(first.map((frame) => frame.playId)).size).toBe(first.length);
    expect(first.map((frame) => frame.sequence)).toEqual(
      [...first.map((frame) => frame.sequence)].sort((a, b) => a - b),
    );
    for (const required of frames.filter(isRequiredCondensedFrame))
      expect(first.map((frame) => frame.playId)).toContain(required.playId);
    expect(first.at(-1)?.terminal).toBe(true);
  }, 15_000);

  it('keeps every Sunday Proof highlight attached to a retained causal link and play', () => {
    const world = resolvedWorld();
    const game = world.football.games[0]!;
    const view = buildPackageFPostgameView(world, VIEWER, game.id);

    for (const highlight of view.sundayProof.highlights) {
      const link = world.football.causalLinks.find(
        (candidate) => candidate.id === highlight.causalLinkId,
      );
      expect(link).toBeDefined();
      expect(link?.playId).toBe(highlight.playId);
      expect(game.playIds).toContain(highlight.playId);
      expect(highlight.inputRefs.length).toBeGreaterThan(0);
    }
  }, 15_000);

  it('may truthfully return zero Sunday Proof highlights when no supported causal links exist', () => {
    const base = resolvedWorld();
    const world = {
      ...base,
      football: { ...base.football, causalLinks: [] },
    };
    const game = world.football.games[0]!;
    const view = buildPackageFPostgameView(world, VIEWER, game.id);
    expect(view.sundayProof.highlights).toEqual([]);
  }, 15_000);

  it('leaves world fingerprint and RNG byte-stable across all presentation reads', () => {
    const world = resolvedWorld();
    const game = world.football.games[0]!;
    const fingerprint = fingerprintWorld(world);
    const rng = { ...world.rng };

    const view = buildPackageFPostgameView(world, VIEWER, game.id);
    selectCondensedGameCastFrames(view.gameCast.frames);
    buildPackageFPostgameView(world, VIEWER, game.id);

    expect(fingerprintWorld(world)).toBe(fingerprint);
    expect(world.rng).toEqual(rng);
  }, 15_000);
});
