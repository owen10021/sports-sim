import type { FootballCausalInputRef, ResolvedPlayFact } from './football';
import {
  fastSimSummary,
  footballReplayFacts,
  gameCastFrames,
  type FastSimSummary,
  type GameCastFrame,
} from './gameCast';
import {
  buildFootballDecisionView,
  type FootballDecisionView,
} from './footballView';
import type { EntityId, RecordId } from './ids';
import {
  packageFReadMeta,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';
import {
  sundayProofForOrganization,
  type OrganizationSundayProofLink,
} from './sundayProof';
import type { FootballWorld } from './world';

export interface PackageFGameCastPreState {
  readonly period: number;
  readonly clockSecondsRemaining: number;
  readonly down: number;
  readonly yardsToGo: number;
  readonly yardLine: number;
  readonly homeScore: number;
  readonly awayScore: number;
}

export interface PackageFGameCastFrame extends GameCastFrame {
  /** Public pre-play situation retained with the ledger, so fourth down is not guessed. */
  readonly pre: PackageFGameCastPreState;
}

export type PackageFCondensedReason =
  | 'score_change'
  | 'turnover'
  | 'fourth_down'
  | 'late_high_leverage'
  | 'terminal';

export interface PackageFSundayProofHighlight {
  readonly causalLinkId: RecordId;
  readonly playId: RecordId;
  readonly sequence: number;
  readonly reasons: readonly Exclude<PackageFCondensedReason, 'terminal'>[];
  readonly participantPlayerIds: readonly EntityId[];
  readonly inputRefs: readonly FootballCausalInputRef[];
  readonly resultKind: OrganizationSundayProofLink['consequenceRef']['resultKind'];
}

export interface PackageFSundayProofSummary {
  readonly organizationId: EntityId;
  readonly gameId: RecordId;
  readonly highlights: readonly PackageFSundayProofHighlight[];
}

export interface PackageFPostgameGameCast {
  readonly frames: readonly PackageFGameCastFrame[];
  readonly condensedFrames: readonly PackageFGameCastFrame[];
  readonly fullPlayCount: number;
}

export interface PackageFPostgameView {
  readonly meta: PackageFReadMeta;
  readonly fastSim: FastSimSummary;
  readonly decisionView: FootballDecisionView;
  readonly gameCast: PackageFPostgameGameCast;
  readonly sundayProof: PackageFSundayProofSummary;
}

const preState = (play: ResolvedPlayFact): PackageFGameCastPreState => ({
  period: play.pre.period,
  clockSecondsRemaining: play.pre.clockSecondsRemaining,
  down: play.pre.down,
  yardsToGo: play.pre.yardsToGo,
  yardLine: play.pre.yardLine,
  homeScore: play.pre.homeScore,
  awayScore: play.pre.awayScore,
});

const packageFGameCastFrames = (
  world: FootballWorld,
  organizationId: EntityId,
  gameId: RecordId,
): PackageFGameCastFrame[] => {
  const facts = footballReplayFacts(world, gameId);
  const frames = gameCastFrames(world, gameId, organizationId);
  if (facts.length !== frames.length)
    throw new Error(`game ${gameId} replay facts and GameCast frames diverge`);
  return frames.map((frame, index) => {
    const fact = facts[index];
    if (fact === undefined || fact.id !== frame.playId)
      throw new Error(`game ${gameId} GameCast identity diverges at ${index}`);
    return { ...frame, pre: preState(fact) };
  });
};

const scoringChange = (frame: PackageFGameCastFrame): boolean =>
  frame.homeScore !== frame.pre.homeScore ||
  frame.awayScore !== frame.pre.awayScore;

const lateHighLeverage = (frame: PackageFGameCastFrame): boolean =>
  frame.pre.period >= 4 &&
  frame.pre.clockSecondsRemaining <= 300 &&
  Math.abs(frame.pre.homeScore - frame.pre.awayScore) <= 8;

const condensedReasons = (
  frame: PackageFGameCastFrame,
): PackageFCondensedReason[] => {
  const reasons: PackageFCondensedReason[] = [];
  if (scoringChange(frame)) reasons.push('score_change');
  if (frame.turnover !== null) reasons.push('turnover');
  if (frame.pre.down === 4) reasons.push('fourth_down');
  if (lateHighLeverage(frame)) reasons.push('late_high_leverage');
  if (frame.terminal) reasons.push('terminal');
  return reasons;
};

/**
 * Pure presentation selection over the already-resolved ledger. It never resolves a snap,
 * draws RNG, reorders facts or invents a fourth down from post-play state.
 */
export const selectCondensedGameCastFrames = (
  frames: readonly PackageFGameCastFrame[],
): readonly PackageFGameCastFrame[] =>
  frames.filter((frame) => condensedReasons(frame).length > 0);

const salience = (frame: PackageFGameCastFrame): number => {
  let score = 0;
  if (scoringChange(frame)) score += 5;
  if (frame.turnover !== null) score += 5;
  if (frame.pre.down === 4) score += 2;
  if (lateHighLeverage(frame)) score += 2;
  return score;
};

/**
 * Sparse Sunday Proof: only disclosure-safe causal links attached to genuinely salient recorded
 * plays. No highlight is manufactured just to fill the postgame screen.
 */
export const buildPackageFSundayProofSummary = (
  world: FootballWorld,
  viewer: PackageFViewer,
  gameId: RecordId,
  frames: readonly PackageFGameCastFrame[] = packageFGameCastFrames(
    world,
    viewer.organizationId,
    gameId,
  ),
): PackageFSundayProofSummary => {
  const proof = sundayProofForOrganization(
    world,
    viewer.organizationId,
    gameId,
  );
  const ranked = frames
    .map((frame) => ({ frame, score: salience(frame) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.frame.sequence - b.frame.sequence)
    .slice(0, 5)
    .sort((a, b) => a.frame.sequence - b.frame.sequence);

  const highlights: PackageFSundayProofHighlight[] = [];
  for (const { frame } of ranked) {
    const link = proof.links
      .filter(
        (candidate) =>
          candidate.playId === frame.playId && candidate.inputRefs.length > 0,
      )
      .sort((a, b) => a.id.localeCompare(b.id))[0];
    if (link === undefined) continue;
    const reasons = condensedReasons(frame).filter(
      (reason): reason is Exclude<PackageFCondensedReason, 'terminal'> =>
        reason !== 'terminal',
    );
    if (reasons.length === 0) continue;
    highlights.push({
      causalLinkId: link.id,
      playId: link.playId,
      sequence: frame.sequence,
      reasons,
      participantPlayerIds: [...link.participantPlayerIds],
      inputRefs: link.inputRefs.map((ref) => ({ ...ref })),
      resultKind: link.consequenceRef.resultKind,
    });
  }
  return {
    organizationId: viewer.organizationId,
    gameId,
    highlights,
  };
};

export const buildPackageFPostgameView = (
  world: FootballWorld,
  viewer: PackageFViewer,
  gameId: RecordId,
): PackageFPostgameView => {
  const meta = packageFReadMeta(world, viewer);
  const frames = packageFGameCastFrames(world, viewer.organizationId, gameId);
  return {
    meta,
    fastSim: fastSimSummary(world, gameId),
    decisionView: buildFootballDecisionView(
      world,
      viewer.organizationId,
      viewer.actorPersonId,
      gameId,
    ),
    gameCast: {
      frames,
      condensedFrames: selectCondensedGameCastFrames(frames),
      fullPlayCount: frames.length,
    },
    sundayProof: buildPackageFSundayProofSummary(world, viewer, gameId, frames),
  };
};
