import { describe, expect, it } from 'vitest';
import {
  buildPackageFDraftHistory,
  buildPackageFScoutingView,
  buildPackageFWarRoomView,
  canonicalString,
  entityId,
  recordId,
  SYNTHETIC_PACKAGE_C_RULESET,
  type DraftBoardRevision,
  type FootballWorld,
  type PackageFViewer,
} from '../src/index';
import {
  NF,
  SP,
  newPackageCKernel,
  tierBelief,
} from './support/packageCHarness';
import {
  DRAFT_DAY,
  advanceTo,
  openedDraft,
  pickFor,
  sessionOf,
} from './support/draftHarness';
import { okResult, runnerFor } from './support/orgHarness';
import {
  NF_PICK,
  NF_SCOUT,
  PROSPECT,
  recordObservation,
  scoutOnce,
} from './support/scoutingHarness';

const VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};

const SECOND = entityId('player-pr-02');

const withBoard = (
  base: FootballWorld,
  needPriority: 'low' | 'normal' | 'high' | 'must_address' = 'normal',
  includeBeliefs = true,
): FootballWorld => {
  const scoutBelief = tierBelief(NF.org, NF.scout, PROSPECT, 'starter');
  const gmBelief = tierBelief(NF.org, NF.gm, PROSPECT, 'rotation');
  const board: DraftBoardRevision = {
    id: recordId('board-package-f-test'),
    organizationId: NF.org,
    draftClassId: base.draft.classes[0]!.id,
    revision: 1,
    tiers: [
      {
        tier: 2,
        entries: [
          {
            playerId: entityId(PROSPECT),
            beliefIds: includeBeliefs ? [scoutBelief.id, gmBelief.id] : [],
            roleProjection: 'edge',
            withinTierOrder: 1,
            needPriority,
            planIds: [],
            noteClaimIds: [],
          },
          {
            playerId: SECOND,
            beliefIds: [],
            roleProjection: null,
            withinTierOrder: null,
            needPriority: 'normal',
            planIds: [],
            noteClaimIds: [],
          },
        ],
      },
    ],
    createdAt: base.simDate,
    supersedesBoardRevisionId: null,
    organizationProposalId: recordId('proposal-package-f-board'),
    createdByPersonId: NF.gm,
  };
  return {
    ...base,
    information: {
      ...base.information,
      beliefs: includeBeliefs
        ? [...base.information.beliefs, scoutBelief, gmBelief]
        : base.information.beliefs,
    },
    draft: { ...base.draft, boards: [...base.draft.boards, board] },
  };
};

const alterLatentTruth = (base: FootballWorld): FootballWorld => ({
  ...base,
  rng: { ...base.rng, draws: base.rng.draws + 777 },
  roster: {
    ...base.roster,
    players: base.roster.players.map((player) => ({
      ...player,
      capabilities: player.capabilities.map((capability, index) => ({
        ...capability,
        valueBp: index % 2 === 0 ? 1 : 9999,
      })),
    })),
  },
  development: {
    ...base.development,
    playerProfiles: base.development.playerProfiles.map((profile) => ({
      ...profile,
      adaptabilityBp: 1,
      processingBp: 9999,
      recoveryBp: 1,
      durabilityBp: 9999,
    })),
  },
});

describe('Package F scouting and board truth', () => {
  it('is byte-identical when only latent capability/development/RNG truth changes', () => {
    const base = withBoard(newPackageCKernel().world);
    const altered = alterLatentTruth(base);
    expect(
      canonicalString(
        buildPackageFWarRoomView(base, VIEWER, SYNTHETIC_PACKAGE_C_RULESET),
      ),
    ).toBe(
      canonicalString(
        buildPackageFWarRoomView(altered, VIEWER, SYNTHETIC_PACKAGE_C_RULESET),
      ),
    );
    expect(canonicalString(buildPackageFScoutingView(base, VIEWER))).toBe(
      canonicalString(buildPackageFScoutingView(altered, VIEWER)),
    );
  });

  it('keeps board tier separate when recorded need priority changes', () => {
    const normal = buildPackageFWarRoomView(
      withBoard(newPackageCKernel().world, 'normal'),
      VIEWER,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    const urgent = buildPackageFWarRoomView(
      withBoard(newPackageCKernel().world, 'must_address'),
      VIEWER,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    const a = normal.boardTiers[0]!.prospects.find(
      (p) => p.playerId === PROSPECT,
    )!;
    const b = urgent.boardTiers[0]!.prospects.find(
      (p) => p.playerId === PROSPECT,
    )!;
    expect(a.boardTier).toBe(2);
    expect(b.boardTier).toBe(2);
    expect(a.selectionRecommendation).not.toBe(b.selectionRecommendation);
    expect(canonicalString(normal)).not.toMatch(
      /potential|overall|true[_ ]?rating/i,
    );
  });

  it('shows only the viewer organization scouting work', () => {
    const r = runnerFor(newPackageCKernel());
    const a = recordObservation(r, {
      org: NF.org,
      by: NF_SCOUT,
      dimension: 'burst',
      signal: 'positive',
      family: 'nf-family-a',
    });
    const b = recordObservation(r, {
      org: NF.org,
      by: NF_SCOUT,
      dimension: 'processing',
      signal: 'positive',
      family: 'nf-family-b',
    });
    const report = scoutOnce(r, NF.org, NF_SCOUT, [a, b], {
      decisionContext: { kind: 'draft_selection', pickId: NF_PICK },
    });
    const view = buildPackageFScoutingView(r.kernel.world, VIEWER);
    expect(view.reports.map((item) => item.id)).toContain(report.id);
    expect(view.questions.every((item) => item.organizationId === NF.org)).toBe(
      true,
    );
    expect(
      view.assignments.every((item) => item.organizationId === NF.org),
    ).toBe(true);
    expect(view.reports.every((item) => item.organizationId === NF.org)).toBe(
      true,
    );
  });
});

describe('Package F staff disagreement', () => {
  it('preserves conflicting real beliefs as separate attributed advocacy', () => {
    const view = buildPackageFWarRoomView(
      withBoard(newPackageCKernel().world),
      VIEWER,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    const prospect = view.boardTiers[0]!.prospects.find(
      (item) => item.playerId === PROSPECT,
    )!;
    expect(prospect.staffAdvocacy.map((item) => item.personId).sort()).toEqual(
      [NF.gm, NF.scout].sort(),
    );
    expect(
      new Set(
        prospect.staffAdvocacy.map((item) => canonicalString(item.assessment)),
      ).size,
    ).toBe(2);
    expect(prospect).not.toHaveProperty('consensusPercent');
  });

  it('does not invent advocacy when no belief/plan supports it', () => {
    const view = buildPackageFWarRoomView(
      withBoard(newPackageCKernel().world, 'normal', false),
      VIEWER,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    expect(
      view.boardTiers[0]!.prospects.find((item) => item.playerId === PROSPECT)!
        .staffAdvocacy,
    ).toEqual([]);
  });
});

describe('Package F War Room flow and history', () => {
  it('shows the public clock, recent picks, next user pick and remaining owned capital without a wall-clock countdown', () => {
    const r = runnerFor(newPackageCKernel());
    openedDraft(r);
    okResult(pickFor(r, PROSPECT));
    const world = withBoard(r.kernel.world);
    const view = buildPackageFWarRoomView(
      world,
      VIEWER,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    expect(view.session?.sessionId).toBe(sessionOf(r).id);
    expect(view.recentSelections).toHaveLength(1);
    expect(view.nextUserPick?.organizationId).toBe(NF.org);
    expect(
      view.remainingOwnedCapital.every(
        (pick) => pick.ownerOrganizationId === NF.org,
      ),
    ).toBe(true);
    expect(view).not.toHaveProperty('secondsRemaining');

    const beforeClock = view.currentPick;
    okResult(r.run({ type: 'AdvanceDays', days: 30 }));
    const after = buildPackageFWarRoomView(
      withBoard(r.kernel.world),
      VIEWER,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    expect(after.currentPick).toEqual(beforeClock);
  });

  it('carries only the safe trade communication/framework projection', () => {
    const base = withBoard(newPackageCKernel().world);
    const rivalPick = base.draft.picks.find(
      (pick) =>
        pick.ownerOrganizationId === SP.org && pick.status === 'available',
    )!;
    const inquiryId = recordId('inquiry-package-f-war-room');
    const world: FootballWorld = {
      ...base,
      market: {
        ...base.market,
        inquiries: [
          ...base.market.inquiries,
          {
            id: inquiryId,
            askingOrganizationId: NF.org,
            askedBy: NF.gm,
            contactedOrganizationId: SP.org,
            asset: { kind: 'draft_pick', pickId: rivalPick.id },
            direction: 'seek',
            createdAt: base.simDate,
          },
        ],
        responses: [
          ...base.market.responses,
          {
            kind: 'inquiry_response',
            id: recordId('response-package-f-war-room'),
            inquiryId,
            respondingOrganizationId: SP.org,
            band: 'interested',
            basisHash: 'private-rival-basis-must-not-leak',
            createdAt: base.simDate,
          },
        ],
      },
    };
    const view = buildPackageFWarRoomView(
      world,
      VIEWER,
      SYNTHETIC_PACKAGE_C_RULESET,
    );
    expect(view.tradeContext.inquiries.map((item) => item.id)).toContain(
      inquiryId,
    );
    expect(view.tradeContext.inquiryResponses[0]?.band).toBe('interested');
    expect(canonicalString(view.tradeContext)).not.toContain('basisHash');
    expect(canonicalString(view.tradeContext)).not.toContain(
      'private-rival-basis',
    );
  });

  it('preserves as-of board evaluations after later unrelated career truth changes', () => {
    const r = runnerFor(newPackageCKernel());
    advanceTo(r, DRAFT_DAY);
    const base = withBoard(r.kernel.world);
    const history = buildPackageFDraftHistory(base, VIEWER, 2027);
    const laterBelief = tierBelief(
      NF.org,
      NF.gm,
      PROSPECT,
      'future-outcome-rewrite',
    );
    const later: FootballWorld = alterLatentTruth({
      ...base,
      information: {
        ...base.information,
        beliefs: [...base.information.beliefs, laterBelief],
      },
    });
    const after = buildPackageFDraftHistory(later, VIEWER, 2027);
    expect(canonicalString(after)).toBe(canonicalString(history));
    expect(history.boardSnapshots[0]!.evaluations.length).toBe(2);
    expect(canonicalString(history)).not.toContain('future-outcome-rewrite');
  });
});
