import type { CanonicalValue } from './audit';
import { buildDraftBoardView, latestBoard } from './draftBoardCommands';
import { buildDraftSessionView, type DraftSessionView } from './draftCommands';
import type {
  DraftBoardEntry,
  DraftBoardRevision,
  DraftPickAsset,
  DraftSelection,
  NeedPriority,
} from './draft';
import type { EntityId, RecordId } from './ids';
import { isBeliefVisibleTo, isClaimVisibleTo } from './knowledgeView';
import type { LeagueRulesetManifest } from './ruleset';
import type {
  ScoutingAssignment,
  ScoutingQuestion,
  ScoutingReport,
} from './scouting';
import type { FootballWorld } from './world';
import {
  compareText,
  packageFReadMeta,
  publicEntityName,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';
import {
  buildPackageFTradeWorkspace,
  type PackageFFrontOfficeAction,
  type PackageFInquiryResponseView,
  type PackageFTradeResponseView,
} from './packageFFrontOfficeView';
import {
  buildPackageFRosterView,
  type PackageFRosterRow,
} from './packageFTeamView';
import type { MarketInquiry, TradeOfferRecord } from './market';
import type { ConfidenceBand } from './information';

export interface PackageFScoutingView {
  readonly meta: PackageFReadMeta;
  readonly questions: readonly ScoutingQuestion[];
  readonly assignments: readonly ScoutingAssignment[];
  readonly reports: readonly ScoutingReport[];
  readonly boards: readonly DraftBoardRevision[];
}

export type PackageFSelectionRecommendation =
  'priority_need' | 'need_fit' | 'board_value' | 'depth_only';

export interface PackageFStaffAdvocacy {
  readonly beliefId: RecordId;
  readonly personId: EntityId;
  readonly personName: string;
  readonly assessmentType: string;
  readonly assessment: CanonicalValue;
  readonly confidence: ConfidenceBand;
  readonly evidenceClaimIds: readonly RecordId[];
  readonly formedAt: string;
}

export interface PackageFWarRoomProspect {
  readonly playerId: EntityId;
  readonly playerName: string;
  readonly boardTier: number;
  readonly withinTierOrder: number | null;
  readonly roleProjection: string | null;
  readonly needPriority: NeedPriority;
  readonly selectionRecommendation: PackageFSelectionRecommendation;
  readonly beliefIds: readonly RecordId[];
  readonly planIds: readonly RecordId[];
  readonly noteClaimIds: readonly RecordId[];
  readonly staffAdvocacy: readonly PackageFStaffAdvocacy[];
}

export interface PackageFWarRoomTier {
  readonly tier: number;
  readonly prospects: readonly PackageFWarRoomProspect[];
}

export interface PackageFWarRoomPick {
  readonly pickId: RecordId;
  readonly season: number;
  readonly round: number;
  readonly slot: number | null;
  readonly organizationId: EntityId;
}

export interface PackageFRecentDraftSelection {
  readonly selectionId: RecordId;
  readonly pickId: RecordId;
  readonly organizationId: EntityId;
  readonly organizationName: string;
  readonly playerId: EntityId;
  readonly playerName: string;
  readonly selectedAt: string;
}

export interface PackageFWarRoomTradeContext {
  readonly inquiries: readonly MarketInquiry[];
  readonly inquiryResponses: readonly PackageFInquiryResponseView[];
  readonly offers: readonly TradeOfferRecord[];
  readonly offerResponses: readonly PackageFTradeResponseView[];
  readonly allowedActions: readonly PackageFFrontOfficeAction[];
}

export interface PackageFWarRoomView {
  readonly meta: PackageFReadMeta;
  readonly draftClassId: RecordId | null;
  readonly session: DraftSessionView | null;
  readonly currentPick: DraftSessionView['onTheClock'];
  readonly nextUserPick: PackageFWarRoomPick | null;
  readonly remainingOwnedCapital: readonly DraftPickAsset[];
  readonly currentBoardRevisionId: RecordId | null;
  readonly boardTiers: readonly PackageFWarRoomTier[];
  readonly recentSelections: readonly PackageFRecentDraftSelection[];
  readonly rosterContext: readonly PackageFRosterRow[];
  readonly tradeContext: PackageFWarRoomTradeContext;
}

export interface PackageFHistoricalEvaluation {
  readonly beliefId: RecordId;
  readonly authorPersonId: EntityId;
  readonly authorName: string;
  readonly playerId: EntityId;
  readonly assessmentType: string;
  readonly assessment: CanonicalValue;
  readonly confidence: ConfidenceBand;
  readonly evidenceClaimIds: readonly RecordId[];
  readonly formedAt: string;
}

export interface PackageFDraftBoardSnapshot {
  readonly boardId: RecordId;
  readonly revision: number;
  readonly draftClassId: RecordId;
  readonly createdAt: string;
  readonly tiers: readonly DraftBoardRevision['tiers'][number][];
  readonly evaluations: readonly PackageFHistoricalEvaluation[];
}

export interface PackageFDraftHistoryView {
  readonly meta: PackageFReadMeta;
  readonly season: number;
  readonly selections: readonly PackageFRecentDraftSelection[];
  readonly boardSnapshots: readonly PackageFDraftBoardSnapshot[];
}

const recommendationFor = (
  needPriority: NeedPriority,
): PackageFSelectionRecommendation => {
  switch (needPriority) {
    case 'must_address':
      return 'priority_need';
    case 'high':
      return 'need_fit';
    case 'normal':
      return 'board_value';
    case 'low':
      return 'depth_only';
  }
};

const visibleBeliefs = (world: FootballWorld, viewer: PackageFViewer) =>
  world.information.beliefs.filter((belief) =>
    isBeliefVisibleTo(
      world,
      viewer.organizationId,
      viewer.actorPersonId,
      belief,
    ),
  );

const currentVisibleBeliefIds = (
  world: FootballWorld,
  viewer: PackageFViewer,
): Set<string> => {
  const visible = visibleBeliefs(world, viewer);
  const superseded = new Set(
    visible.flatMap((belief) =>
      belief.supersedesBeliefId === null ? [] : [belief.supersedesBeliefId],
    ),
  );
  return new Set(
    visible
      .filter((belief) => !superseded.has(belief.id))
      .map((belief) => belief.id),
  );
};

const advocacyFor = (
  world: FootballWorld,
  viewer: PackageFViewer,
  entry: DraftBoardEntry,
): PackageFStaffAdvocacy[] => {
  const current = currentVisibleBeliefIds(world, viewer);
  return entry.beliefIds
    .flatMap((beliefId): PackageFStaffAdvocacy[] => {
      if (!current.has(beliefId)) return [];
      const belief = world.information.beliefs.find(
        (candidate) => candidate.id === beliefId,
      );
      if (
        belief === undefined ||
        belief.organizationId !== viewer.organizationId ||
        belief.subject.kind !== 'entity' ||
        belief.subject.id !== entry.playerId
      )
        return [];
      return [
        {
          beliefId: belief.id,
          personId: belief.authorPersonId,
          personName: publicEntityName(world, belief.authorPersonId),
          assessmentType: belief.assessmentType,
          assessment: belief.assessment,
          confidence: belief.confidence,
          evidenceClaimIds: [...belief.evidenceClaimIds],
          formedAt: belief.formedAt,
        },
      ];
    })
    .sort(
      (a, b) =>
        compareText(a.personId, b.personId) ||
        compareText(a.beliefId, b.beliefId),
    );
};

const boardTiers = (
  world: FootballWorld,
  viewer: PackageFViewer,
  board: DraftBoardRevision | undefined,
): PackageFWarRoomTier[] =>
  (board?.tiers ?? []).map((tier) => ({
    tier: tier.tier,
    prospects: tier.entries.map((entry) => ({
      playerId: entry.playerId,
      playerName: publicEntityName(world, entry.playerId),
      boardTier: tier.tier,
      withinTierOrder: entry.withinTierOrder,
      roleProjection: entry.roleProjection,
      needPriority: entry.needPriority,
      selectionRecommendation: recommendationFor(entry.needPriority),
      beliefIds: [...entry.beliefIds],
      planIds: [...entry.planIds],
      noteClaimIds: [...entry.noteClaimIds],
      staffAdvocacy: advocacyFor(world, viewer, entry),
    })),
  }));

export const buildPackageFScoutingView = (
  world: FootballWorld,
  viewer: PackageFViewer,
): PackageFScoutingView => {
  const meta = packageFReadMeta(world, viewer);
  const visibleBeliefIds = new Set(
    visibleBeliefs(world, viewer).map((belief) => belief.id),
  );
  const visibleClaimIds = new Set(
    world.information.claims
      .filter((claim) =>
        isClaimVisibleTo(
          world,
          viewer.organizationId,
          viewer.actorPersonId,
          claim,
        ),
      )
      .map((claim) => claim.id),
  );
  const boardView = buildDraftBoardView(
    world,
    viewer.organizationId,
    viewer.actorPersonId,
  );
  return {
    meta,
    questions: world.scouting.questions
      .filter((question) => question.organizationId === viewer.organizationId)
      .sort((a, b) => compareText(a.id, b.id)),
    assignments: world.scouting.assignments
      .filter(
        (assignment) => assignment.organizationId === viewer.organizationId,
      )
      .map((assignment) => ({
        ...assignment,
        evidenceClaimIds: assignment.evidenceClaimIds.filter((id) =>
          visibleClaimIds.has(id),
        ),
      }))
      .sort((a, b) => compareText(a.id, b.id)),
    reports: world.scouting.reports
      .filter(
        (report) =>
          report.organizationId === viewer.organizationId &&
          visibleBeliefIds.has(report.beliefId),
      )
      .map((report) => ({
        ...report,
        evidenceClaimIds: report.evidenceClaimIds.filter((id) =>
          visibleClaimIds.has(id),
        ),
      }))
      .sort((a, b) => compareText(a.id, b.id)),
    boards: boardView.boards,
  };
};

const activeSession = (world: FootballWorld) =>
  world.draft.sessions.find((session) => session.status === 'open') ??
  world.draft.sessions.find((session) => session.status === 'scheduled') ??
  [...world.draft.sessions]
    .filter((session) => session.status === 'complete')
    .sort((a, b) => compareText(b.openedAt, a.openedAt))[0];

const draftClassFor = (
  world: FootballWorld,
  viewer: PackageFViewer,
): RecordId | null => {
  const session = activeSession(world);
  if (session !== undefined) return session.draftClassId;
  const ownBoard = [...world.draft.boards]
    .filter((board) => board.organizationId === viewer.organizationId)
    .sort(
      (a, b) =>
        b.revision - a.revision || compareText(b.createdAt, a.createdAt),
    )[0];
  if (ownBoard !== undefined) return ownBoard.draftClassId;
  return (
    [...world.draft.classes].sort((a, b) => b.season - a.season)[0]?.id ?? null
  );
};

const pickView = (
  pick: DraftPickAsset | undefined,
): PackageFWarRoomPick | null =>
  pick === undefined
    ? null
    : {
        pickId: pick.id,
        season: pick.season,
        round: pick.round,
        slot: pick.slot,
        organizationId: pick.ownerOrganizationId,
      };

const selectionView = (
  world: FootballWorld,
  selection: DraftSelection,
): PackageFRecentDraftSelection => ({
  selectionId: selection.id,
  pickId: selection.pickId,
  organizationId: selection.organizationId,
  organizationName: publicEntityName(world, selection.organizationId),
  playerId: selection.playerId,
  playerName: publicEntityName(world, selection.playerId),
  selectedAt: selection.selectedAt,
});

export const buildPackageFWarRoomView = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
): PackageFWarRoomView => {
  const meta = packageFReadMeta(world, viewer);
  const session = activeSession(world);
  const sessionView =
    session === undefined
      ? null
      : (buildDraftSessionView(world, session.id) ?? null);
  const draftClassId = draftClassFor(world, viewer);
  const currentBoard =
    draftClassId === null
      ? undefined
      : latestBoard(world, viewer.organizationId, draftClassId);
  const remainingOwnedCapital = world.draft.picks
    .filter(
      (pick) =>
        pick.ownerOrganizationId === viewer.organizationId &&
        pick.status === 'available',
    )
    .sort(
      (a, b) =>
        a.season - b.season ||
        a.round - b.round ||
        (a.slot ?? Number.MAX_SAFE_INTEGER) -
          (b.slot ?? Number.MAX_SAFE_INTEGER) ||
        compareText(a.id, b.id),
    );
  const nextUserPick =
    session === undefined
      ? pickView(remainingOwnedCapital[0])
      : pickView(
          session.orderedPickIds
            .slice(session.currentIndex)
            .map((id) => world.draft.picks.find((pick) => pick.id === id))
            .find(
              (pick) =>
                pick?.ownerOrganizationId === viewer.organizationId &&
                pick.status === 'available',
            ),
        );
  const recentSelections = (session?.selectionIds ?? [])
    .flatMap((selectionId): DraftSelection[] => {
      const selection = world.draft.selections.find(
        (candidate) => candidate.id === selectionId,
      );
      return selection === undefined ? [] : [selection];
    })
    .slice(-8)
    .reverse()
    .map((selection) => selectionView(world, selection));
  const trade = buildPackageFTradeWorkspace(world, viewer, ruleset, null);
  return {
    meta,
    draftClassId,
    session: sessionView,
    currentPick: sessionView?.onTheClock ?? null,
    nextUserPick,
    remainingOwnedCapital,
    currentBoardRevisionId: currentBoard?.id ?? null,
    boardTiers: boardTiers(world, viewer, currentBoard),
    recentSelections,
    rosterContext: buildPackageFRosterView(world, viewer, ruleset).rows,
    tradeContext: {
      inquiries: trade.inquiries,
      inquiryResponses: trade.inquiryResponses,
      offers: trade.offers,
      offerResponses: trade.offerResponses,
      allowedActions: trade.allowedActions,
    },
  };
};

const historicalEvaluations = (
  world: FootballWorld,
  viewer: PackageFViewer,
  board: DraftBoardRevision,
): PackageFHistoricalEvaluation[] => {
  const ids = new Set(
    board.tiers.flatMap((tier) =>
      tier.entries.flatMap((entry) => entry.beliefIds),
    ),
  );
  return world.information.beliefs
    .filter(
      (belief) =>
        ids.has(belief.id) &&
        belief.organizationId === viewer.organizationId &&
        isBeliefVisibleTo(
          world,
          viewer.organizationId,
          viewer.actorPersonId,
          belief,
        ) &&
        belief.subject.kind === 'entity',
    )
    .map((belief) => ({
      beliefId: belief.id,
      authorPersonId: belief.authorPersonId,
      authorName: publicEntityName(world, belief.authorPersonId),
      playerId: belief.subject.id as EntityId,
      assessmentType: belief.assessmentType,
      assessment: belief.assessment,
      confidence: belief.confidence,
      evidenceClaimIds: [...belief.evidenceClaimIds],
      formedAt: belief.formedAt,
    }))
    .sort((a, b) => compareText(a.beliefId, b.beliefId));
};

export const buildPackageFDraftHistory = (
  world: FootballWorld,
  viewer: PackageFViewer,
  season: number,
): PackageFDraftHistoryView => {
  const meta = packageFReadMeta(world, viewer);
  const classIds = new Set(
    world.draft.classes
      .filter((draftClass) => draftClass.season === season)
      .map((draftClass) => draftClass.id),
  );
  const pickIds = new Set(
    world.draft.picks
      .filter((pick) => pick.season === season)
      .map((pick) => pick.id),
  );
  const boardView = buildDraftBoardView(
    world,
    viewer.organizationId,
    viewer.actorPersonId,
  );
  return {
    meta,
    season,
    selections: world.draft.selections
      .filter((selection) => pickIds.has(selection.pickId))
      .map((selection) => selectionView(world, selection))
      .sort(
        (a, b) =>
          compareText(a.selectedAt, b.selectedAt) ||
          compareText(a.pickId, b.pickId),
      ),
    boardSnapshots: boardView.boards
      .filter((board) => classIds.has(board.draftClassId))
      .map((board) => ({
        boardId: board.id,
        revision: board.revision,
        draftClassId: board.draftClassId,
        createdAt: board.createdAt,
        tiers: board.tiers,
        evaluations: historicalEvaluations(world, viewer, board),
      }))
      .sort(
        (a, b) => a.revision - b.revision || compareText(a.boardId, b.boardId),
      ),
  };
};
