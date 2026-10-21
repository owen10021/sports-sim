import type { DecisionCategory, DecisionRight } from './authority';
import {
  buildAcquisitionDecisionView,
  type PublicContractFact,
  type PublicPickFact,
  type PublicPlayerFact,
} from './acquisitionView';
import {
  previewAcquisitionImpact,
  tradeCapacityProblems,
  type AcquisitionImpactPreview,
  type CapacityProblem,
} from './acquisitionImpact';
import {
  assetKey,
  tradePackageProblems,
  type AcquisitionAssetRef,
  type TradePackageV1,
  type TradeProblem,
} from './assets';
import {
  releaseImpactAt,
  type CapPosition,
  type ReleaseImpact,
} from './contractMath';
import { capPositionForSeasonAt } from './nflCapAccounting';
import type { ContractTermsV1, SeasonAmount } from './contracts';
import type { EntityId, RecordId } from './ids';
import { isUndraftedProspect } from './draft';
import { offerCapDeltasAt, offerCharges } from './freeAgency';
import type {
  ContractOfferRecord,
  ContractOfferResponse,
  InquiryResponse,
  MarketInquiry,
  Reservation,
  RoleCommitment,
  TradeInterestBand,
  TradeOfferRecord,
  TradeOfferResponse,
} from './market';
import {
  activeRightsFor,
  currentRosterMembership,
  seasonOfDate,
  type RosterCapacity,
  type RosterStatus,
} from './roster';
import { MoneyError, transactionSeasonRules } from './economy';
import type { LeagueRulesetManifest } from './ruleset';
import type { FootballWorld } from './world';
import {
  compareText,
  packageFAction,
  packageFReadMeta,
  publicEntityName,
  PackageFViewError,
  type PackageFAction,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';
import {
  buildPackageFAssessments,
  buildPackageFContractSummary,
  createPackageFPlayerContext,
  type PackageFAssessments,
  type PackageFContractSummary,
} from './packageFPlayerView';

/**
 * Package F front-office projections. They deliberately compose the accepted Package C
 * market/cap/authority rules instead of inventing any valuation, acceptance probability or
 * hidden willingness. Player-private preference/evaluation code is not imported here.
 */

export type PackageFFrontOfficeDisabledReason =
  'missing_right' | 'market_closed' | 'trade_deadline_passed';

export interface PackageFFrontOfficeAction extends Omit<
  PackageFAction,
  'disabledReason'
> {
  readonly disabledReason: PackageFFrontOfficeDisabledReason | null;
}

export interface PackageFTradeResponseView {
  readonly offerId: RecordId;
  readonly offerRevision: number;
  readonly respondingOrganizationId: EntityId;
  readonly disposition: TradeOfferResponse['disposition'];
  readonly communicated: readonly string[];
  readonly createdAt: string;
}

export interface PackageFInquiryResponseView {
  readonly inquiryId: RecordId;
  readonly respondingOrganizationId: EntityId;
  readonly band: TradeInterestBand;
  readonly createdAt: string;
}

export interface PackageFTradeDraftView {
  readonly package: TradePackageV1;
  readonly packageProblems: readonly TradeProblem[];
  readonly capacityProblems: readonly CapacityProblem[];
  readonly ownImpact: AcquisitionImpactPreview;
}

export interface PackageFTradeWorkspaceView {
  readonly meta: PackageFReadMeta;
  readonly own: {
    readonly roster: readonly PublicPlayerFact[];
    readonly capBySeason: readonly CapPosition[];
    readonly capacity: RosterCapacity;
    readonly picks: readonly PublicPickFact[];
    readonly reservationIds: readonly RecordId[];
  };
  readonly publicContext: {
    readonly players: readonly PublicPlayerFact[];
    readonly contracts: readonly PublicContractFact[];
    readonly picks: readonly PublicPickFact[];
  };
  readonly inquiries: readonly MarketInquiry[];
  readonly inquiryResponses: readonly PackageFInquiryResponseView[];
  readonly offers: readonly TradeOfferRecord[];
  readonly offerResponses: readonly PackageFTradeResponseView[];
  /** Stable refs the user's club may place on its side of a UI-authored draft. */
  readonly ownAssetRefs: readonly AcquisitionAssetRef[];
  /** Stable public refs the user may place on the counterparty side of a draft. */
  readonly candidateAssetRefs: readonly AcquisitionAssetRef[];
  readonly candidatePlayerIds: readonly EntityId[];
  readonly candidatePickIds: readonly RecordId[];
  readonly draft: PackageFTradeDraftView | null;
  readonly allowedActions: readonly PackageFFrontOfficeAction[];
}

export interface PackageFContractOfferView {
  readonly offerId: RecordId;
  readonly revision: number;
  readonly playerId: EntityId;
  readonly terms: ContractTermsV1;
  readonly roleCommitment: RoleCommitment;
  readonly targetRosterStatus: RosterStatus;
  readonly extension: boolean;
  /** Own-front-office strategy: legitimate for the organization that authored it. */
  readonly contingencyGroupId: string | null;
  /** Own-front-office ordering: never shown for another organization. */
  readonly priority: number;
  readonly submittedAt: string;
  readonly expiresAt: string | null;
  readonly status: ContractOfferRecord['status'];
  readonly reservationId: RecordId | null;
  readonly communicated: readonly string[];
  readonly capCharges: readonly SeasonAmount[];
  readonly capAfterBySeason: readonly {
    readonly season: number;
    readonly cap: number;
    readonly committedBefore: number;
    readonly spaceBefore: number;
    readonly addedCharge: number;
    readonly spaceAfter: number;
  }[];
}

export interface PackageFContractCommunicationView {
  readonly offerId: RecordId;
  readonly offerRevision: number;
  readonly disposition: ContractOfferResponse['disposition'];
  readonly communicated: readonly string[];
  readonly createdAt: string;
}

export interface PackageFContractOfferRules {
  readonly currentSeason: number;
  readonly minYears: number;
  readonly maxYears: number;
  readonly minimumBaseSalary: number;
}

export interface PackageFContractWorkspaceView {
  readonly meta: PackageFReadMeta;
  readonly player: {
    readonly playerId: EntityId;
    readonly name: string;
    readonly primaryRole: string;
    readonly holderOrganizationId: EntityId | null;
    readonly rosterStatus: RosterStatus | null;
  };
  readonly contract: PackageFContractSummary | null;
  readonly staffAssessments: PackageFAssessments;
  readonly offerRules: PackageFContractOfferRules;
  readonly ownOffers: readonly PackageFContractOfferView[];
  readonly communications: readonly PackageFContractCommunicationView[];
  readonly releaseConsequences: ReleaseImpact | null;
  readonly releaseConsequencesUnavailableReason?: string;
  readonly allowedActions: readonly PackageFFrontOfficeAction[];
}

export interface PackageFFreeAgentCandidate {
  readonly playerId: EntityId;
  readonly name: string;
  readonly primaryRole: string;
  readonly birthDate: string;
}

export interface PackageFFallbackGroup {
  readonly contingencyGroupId: string;
  readonly offerIds: readonly RecordId[];
}

export interface PackageFFreeAgencyBoardView {
  readonly meta: PackageFReadMeta;
  readonly offerRules: PackageFContractOfferRules;
  readonly candidates: readonly PackageFFreeAgentCandidate[];
  readonly ownOffers: readonly PackageFContractOfferView[];
  readonly fallbackGroups: readonly PackageFFallbackGroup[];
  readonly reservations: readonly {
    readonly reservationId: RecordId;
    readonly sourceKind: Reservation['sourceKind'];
    readonly sourceRecordId: RecordId;
    readonly capBySeason: readonly SeasonAmount[];
    readonly rosterSlotStatus: RosterStatus | null;
    readonly contingencyGroupId: string | null;
    readonly createdAt: string;
  }[];
  readonly communications: readonly PackageFContractCommunicationView[];
  readonly capBySeason: readonly CapPosition[];
  readonly capacity: RosterCapacity;
  readonly allowedActions: readonly PackageFFrontOfficeAction[];
}

const transactionRules = (ruleset: LeagueRulesetManifest) => {
  const tx = ruleset.rules.transactions;
  if (tx === undefined)
    throw new PackageFViewError('the ruleset has no transaction rules');
  return tx;
};

const contractOfferRules = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
): PackageFContractOfferRules => {
  const tx = transactionRules(ruleset);
  return {
    currentSeason: seasonOfDate(world.simDate),
    minYears: tx.contracts.minYears,
    maxYears: tx.contracts.maxYears,
    minimumBaseSalary: tx.contracts.minimumBaseSalary,
  };
};

const frontOfficeAction = (
  world: FootballWorld,
  viewer: PackageFViewer,
  id: string,
  category: DecisionCategory,
  right: DecisionRight,
  marketReason: Exclude<
    PackageFFrontOfficeDisabledReason,
    'missing_right'
  > | null,
): PackageFFrontOfficeAction => {
  const base = packageFAction(world, viewer, id, category, right);
  if (!base.enabled) return base;
  return marketReason === null
    ? base
    : { ...base, enabled: false, disabledReason: marketReason };
};

const freeAgencyReason = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
): 'market_closed' | null => {
  const tx = transactionRules(ruleset);
  const season = transactionSeasonRules(tx, seasonOfDate(world.simDate));
  return world.simDate < season.freeAgencyOpen ||
    world.simDate > season.freeAgencyClose
    ? 'market_closed'
    : null;
};

const tradeReason = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
): 'trade_deadline_passed' | null => {
  const tx = transactionRules(ruleset);
  const season = transactionSeasonRules(tx, seasonOfDate(world.simDate));
  return world.simDate > season.tradeDeadline ? 'trade_deadline_passed' : null;
};

const acquisitionView = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
) => {
  const tx = transactionRules(ruleset);
  const result = buildAcquisitionDecisionView(
    world,
    viewer.organizationId,
    viewer.actorPersonId,
    tx,
  );
  if (!result.ok) throw new PackageFViewError(result.reason);
  return result.view;
};

const latestOwnContractOffers = (
  world: FootballWorld,
  organizationId: EntityId,
): readonly ContractOfferRecord[] => {
  const latest = new Map<RecordId, ContractOfferRecord>();
  for (const offer of world.market.contractOffers) {
    if (offer.organizationId !== organizationId) continue;
    const have = latest.get(offer.id);
    if (have === undefined || offer.revision > have.revision)
      latest.set(offer.id, offer);
  }
  return [...latest.values()].sort(
    (a, b) => compareText(a.playerId, b.playerId) || compareText(a.id, b.id),
  );
};

const offerView = (
  world: FootballWorld,
  ruleset: LeagueRulesetManifest,
  offer: ContractOfferRecord,
): PackageFContractOfferView => {
  const tx = transactionRules(ruleset);
  const charges = offerCharges(world, tx, offer);
  const capDeltas = offerCapDeltasAt(world, tx, [offer]);
  return {
    offerId: offer.id,
    revision: offer.revision,
    playerId: offer.playerId,
    terms: offer.terms,
    roleCommitment: offer.roleCommitment,
    targetRosterStatus: offer.targetRosterStatus,
    extension: offer.extension,
    contingencyGroupId: offer.contingencyGroupId,
    priority: offer.priority,
    submittedAt: offer.submittedAt,
    expiresAt: offer.expiresAt,
    status: offer.status,
    reservationId: offer.reservationId,
    communicated: [...offer.communicated],
    capCharges: charges,
    capAfterBySeason: capDeltas.map((row) => {
      const position = capPositionForSeasonAt(
        world,
        tx,
        offer.organizationId,
        world.simDate,
        row.season,
      );
      return {
        season: row.season,
        cap: position.cap,
        committedBefore: position.committed,
        spaceBefore: position.space,
        addedCharge: row.delta,
        spaceAfter: position.space - row.delta,
      };
    }),
  };
};

const ownContractCommunications = (
  world: FootballWorld,
  offers: readonly ContractOfferRecord[],
): readonly PackageFContractCommunicationView[] => {
  const ownOfferIds = new Set(offers.map((offer) => offer.id));
  return world.market.responses
    .filter(
      (response): response is ContractOfferResponse =>
        response.kind === 'contract_response' &&
        ownOfferIds.has(response.offerId),
    )
    .map((response) => ({
      offerId: response.offerId,
      offerRevision: response.offerRevision,
      disposition: response.disposition,
      communicated: [...response.communicated],
      createdAt: response.createdAt,
    }))
    .sort(
      (a, b) =>
        compareText(a.createdAt, b.createdAt) ||
        compareText(a.offerId, b.offerId),
    );
};

export const buildPackageFTradeWorkspace = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
  draft: TradePackageV1 | null,
): PackageFTradeWorkspaceView => {
  const meta = packageFReadMeta(world, viewer);
  const tx = transactionRules(ruleset);
  const closedReason = tradeReason(world, ruleset);
  const acquisition = acquisitionView(world, viewer, ruleset);
  const involvedOfferIds = new Set(
    acquisition.market.offers.map((offer) => offer.id),
  );
  const inquiryIds = new Set(
    acquisition.market.inquiries
      .concat(acquisition.market.receivedInquiries)
      .map((inquiry) => inquiry.id),
  );
  const inquiryResponses = world.market.responses
    .filter(
      (response): response is InquiryResponse =>
        response.kind === 'inquiry_response' &&
        inquiryIds.has(response.inquiryId),
    )
    .map((response) => ({
      inquiryId: response.inquiryId,
      respondingOrganizationId: response.respondingOrganizationId,
      band: response.band,
      createdAt: response.createdAt,
    }))
    .sort(
      (a, b) =>
        compareText(a.createdAt, b.createdAt) ||
        compareText(a.inquiryId, b.inquiryId),
    );
  const offerResponses = world.market.responses
    .filter(
      (response): response is TradeOfferResponse =>
        response.kind === 'trade_response' &&
        involvedOfferIds.has(response.offerId),
    )
    .map((response) => ({
      offerId: response.offerId,
      offerRevision: response.offerRevision,
      respondingOrganizationId: response.respondingOrganizationId,
      disposition: response.disposition,
      communicated: [...response.communicated],
      createdAt: response.createdAt,
    }))
    .sort(
      (a, b) =>
        compareText(a.createdAt, b.createdAt) ||
        compareText(a.offerId, b.offerId),
    );
  const refsFor = (playerIds: readonly EntityId[]): AcquisitionAssetRef[] =>
    playerIds.flatMap((playerId) =>
      activeRightsFor(world.roster, playerId, world.simDate).map((right) => ({
        kind: 'player_rights' as const,
        playerId,
        rightsId: right.id,
      })),
    );
  const ownAssetRefs: AcquisitionAssetRef[] = [
    ...refsFor(acquisition.own.roster.map((player) => player.playerId)),
    ...acquisition.own.picks
      .filter((pick) => pick.status === 'available')
      .map((pick) => ({ kind: 'draft_pick' as const, pickId: pick.pickId })),
  ].sort((a, b) => compareText(assetKey(a), assetKey(b)));
  const candidateAssetRefs: AcquisitionAssetRef[] = [
    ...refsFor(acquisition.candidateIds.playerIds),
    ...acquisition.candidateIds.pickIds.map((pickId) => ({
      kind: 'draft_pick' as const,
      pickId,
    })),
  ].sort((a, b) => compareText(assetKey(a), assetKey(b)));
  return {
    meta,
    own: {
      roster: acquisition.own.roster,
      capBySeason: acquisition.own.capBySeason,
      capacity: acquisition.own.capacity,
      picks: acquisition.own.picks,
      reservationIds: acquisition.own.reservationIds,
    },
    publicContext: acquisition.publicContext,
    inquiries: [
      ...acquisition.market.inquiries,
      ...acquisition.market.receivedInquiries,
    ],
    inquiryResponses,
    offers: acquisition.market.offers,
    offerResponses,
    ownAssetRefs,
    candidateAssetRefs,
    candidatePlayerIds: acquisition.candidateIds.playerIds,
    candidatePickIds: acquisition.candidateIds.pickIds,
    draft:
      draft === null
        ? null
        : {
            package: draft,
            packageProblems: tradePackageProblems(
              world,
              tx,
              draft,
              world.simDate,
            ),
            capacityProblems: tradeCapacityProblems(
              world,
              tx,
              draft,
              world.simDate,
            ),
            ownImpact: previewAcquisitionImpact(
              world,
              tx,
              draft,
              world.simDate,
              viewer.organizationId,
            ),
          },
    allowedActions: [
      frontOfficeAction(
        world,
        viewer,
        'start_trade_inquiry',
        'acquisition',
        'communicate',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'propose_trade',
        'major_trade',
        'propose',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'approve_trade',
        'major_trade',
        'approve',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'execute_trade',
        'major_trade',
        'execute',
        closedReason,
      ),
    ],
  };
};

export const buildPackageFContractWorkspace = (
  world: FootballWorld,
  viewer: PackageFViewer,
  playerId: EntityId,
  ruleset: LeagueRulesetManifest,
): PackageFContractWorkspaceView => {
  const meta = packageFReadMeta(world, viewer);
  const closedReason = freeAgencyReason(world, ruleset);
  const ctx = createPackageFPlayerContext(world, viewer, ruleset);
  const player = world.roster.players.find(
    (candidate) => candidate.personId === playerId,
  );
  if (player === undefined)
    throw new PackageFViewError('player does not exist');
  const rights = activeRightsFor(world.roster, playerId, world.simDate);
  const membership = currentRosterMembership(
    world.roster,
    playerId,
    world.simDate,
  );
  const holder = rights[0]?.holderOrganizationId ?? null;
  const offers = latestOwnContractOffers(world, viewer.organizationId).filter(
    (offer) => offer.playerId === playerId,
  );
  const activeAgreement = world.contracts.agreements.find(
    (agreement) =>
      agreement.playerId === playerId &&
      agreement.organizationId === viewer.organizationId &&
      agreement.status === 'active',
  );
  let releaseConsequences: ReleaseImpact | null = null;
  let releaseConsequencesUnavailableReason: string | undefined;
  if (activeAgreement !== undefined) {
    try {
      releaseConsequences = releaseImpactAt(
        transactionRules(ruleset).contracts,
        activeAgreement.terms,
        {
          logicalDate: world.simDate,
          leagueSeason: seasonOfDate(world.simDate),
        },
      );
    } catch (error) {
      if (error instanceof MoneyError) {
        releaseConsequencesUnavailableReason = error.message;
      } else {
        throw error;
      }
    }
  }
  return {
    meta,
    player: {
      playerId,
      name: publicEntityName(world, playerId),
      primaryRole: player.primaryRole,
      holderOrganizationId: holder,
      rosterStatus: membership?.status ?? null,
    },
    contract: buildPackageFContractSummary(ctx, playerId),
    staffAssessments: buildPackageFAssessments(ctx, playerId),
    offerRules: contractOfferRules(world, ruleset),
    ownOffers: offers.map((offer) => offerView(world, ruleset, offer)),
    communications: ownContractCommunications(world, offers),
    releaseConsequences,
    ...(releaseConsequencesUnavailableReason === undefined
      ? {}
      : { releaseConsequencesUnavailableReason }),
    allowedActions: [
      frontOfficeAction(
        world,
        viewer,
        'propose_contract',
        'contract',
        'propose',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'communicate_contract_offer',
        'contract',
        'communicate',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'approve_contract',
        'contract',
        'approve',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'execute_contract',
        'contract',
        'execute',
        closedReason,
      ),
    ],
  };
};

export const buildPackageFFreeAgencyBoard = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
): PackageFFreeAgencyBoardView => {
  const meta = packageFReadMeta(world, viewer);
  const closedReason = freeAgencyReason(world, ruleset);
  const acquisition = acquisitionView(world, viewer, ruleset);
  const ownOffers = latestOwnContractOffers(world, viewer.organizationId);
  const offerViews = ownOffers.map((offer) => offerView(world, ruleset, offer));
  const groupMap = new Map<string, RecordId[]>();
  for (const offer of ownOffers) {
    if (offer.contingencyGroupId === null) continue;
    const group = groupMap.get(offer.contingencyGroupId) ?? [];
    group.push(offer.id);
    groupMap.set(offer.contingencyGroupId, group);
  }
  const candidates = world.roster.players
    .filter(
      (player) =>
        activeRightsFor(world.roster, player.personId, world.simDate).length ===
          0 && !isUndraftedProspect(world.draft, player.personId),
    )
    .map((player) => ({
      playerId: player.personId,
      name: publicEntityName(world, player.personId),
      primaryRole: player.primaryRole,
      birthDate: player.birthDate,
    }))
    .sort(
      (a, b) =>
        compareText(a.primaryRole, b.primaryRole) ||
        compareText(a.name, b.name) ||
        compareText(a.playerId, b.playerId),
    );
  const reservations = world.market.reservations
    .filter(
      (reservation) =>
        reservation.organizationId === viewer.organizationId &&
        reservation.status === 'active',
    )
    .map((reservation) => ({
      reservationId: reservation.id,
      sourceKind: reservation.sourceKind,
      sourceRecordId: reservation.sourceRecordId,
      capBySeason: reservation.capBySeason,
      rosterSlotStatus: reservation.rosterSlotStatus,
      contingencyGroupId: reservation.contingencyGroupId,
      createdAt: reservation.createdAt,
    }))
    .sort((a, b) => compareText(a.reservationId, b.reservationId));
  return {
    meta,
    offerRules: contractOfferRules(world, ruleset),
    candidates,
    ownOffers: offerViews,
    fallbackGroups: [...groupMap.entries()]
      .sort(([a], [b]) => compareText(a, b))
      .map(([contingencyGroupId, offerIds]) => ({
        contingencyGroupId,
        offerIds: [...new Set(offerIds)].sort(compareText),
      })),
    reservations,
    communications: ownContractCommunications(world, ownOffers),
    capBySeason: acquisition.own.capBySeason,
    capacity: acquisition.own.capacity,
    allowedActions: [
      frontOfficeAction(
        world,
        viewer,
        'propose_free_agent_offer',
        'contract',
        'propose',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'communicate_free_agent_offer',
        'contract',
        'communicate',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'approve_free_agent_offer',
        'contract',
        'approve',
        closedReason,
      ),
      frontOfficeAction(
        world,
        viewer,
        'execute_free_agent_offer',
        'contract',
        'execute',
        closedReason,
      ),
    ],
  };
};
