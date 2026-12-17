import {
  buildCommandCenterView,
  buildOrganizationDirectory,
  buildReturningBriefing,
  buildPackageFRosterView,
  buildPackageFPlayerProfile,
  buildPackageFPlayerProfileFrom,
  buildPackageFTradeWorkspace,
  buildPackageFContractWorkspace,
  buildPackageFFreeAgencyBoard,
  buildPackageFScoutingView,
  buildPackageFWarRoomView,
  buildPackageFDraftHistory,
  buildPackageFStaffRoom,
  buildPackageFOrganizationMap,
  buildPackageFStaffHistory,
  buildPackageFLeagueWeek,
  buildPackageFHistoryIndex,
  buildPackageFTransactionHistory,
  buildPackageFRecordsView,
  buildPackageFSeasonHistory,
  buildPackageFRivalryHistory,
  buildPackageFGameDayView,
  buildPackageFPostgameView,
  buildPackageGLiveGameView,
  comparePackageFPlayers,
  contractOfferProposalTerms,
  createPackageFPlayerContext,
  DRAFT_SELECTION_TERMS_TYPE,
  draftSelectionTerms,
  entityId,
  recordId,
  agentFor,
  nextMeaningfulBoundary,
  tradePackageTerms,
  type AcquisitionAssetRef,
  type ActorRef,
  type CommandEnvelope,
  type EntityId,
  type FootballWorld,
  type LeagueRulesetManifest,
  type PackageFCommandCenterView,
  type PackageFOrganizationDirectory,
  type PackageFProgressionBoundary,
  type PackageFReturningBriefing,
  type PackageFRosterView,
  type PackageFPlayerProfile,
  type PackageFPlayerComparison,
  type PackageFProfileEntry,
  type PackageFTradeWorkspaceView,
  type PackageFContractWorkspaceView,
  type PackageFFreeAgencyBoardView,
  type PackageFScoutingView,
  type PackageFWarRoomView,
  type PackageFDraftHistoryView,
  type PackageFStaffRoomView,
  type PackageFOrganizationMapView,
  type PackageFStaffHistoryView,
  type PackageFLeagueWeekView,
  type PackageFHistoryIndexView,
  type PackageFTransactionHistoryView,
  type PackageFRecordsView,
  type PackageFSeasonHistoryView,
  type PackageFRivalryHistoryView,
  type PackageFGameDayView,
  type PackageFPostgameView,
  type PackageGLiveGameView,
  type ContractTermsV1,
  type RoleCommitment,
  type RosterStatus,
  type RosterStatusAction,
  type TradePackageV1,
  type WorldSeedManifest,
} from '@sport-sim/sim-core';
import {
  verifySavedCareer,
  verifySavedReplay,
  type DiagnosticLine,
} from '../diagnostics/careerDiagnostics';
import type {
  CareerLifecycle,
  CareerView,
  LifecycleEvent,
} from '../lifecycle/careerLifecycle';
import {
  ProductPreferencesError,
  evaluateSetup,
  type GameCastMode,
  type GuidanceMode,
  type ProductPreferencesPatch,
  type ProductPreferencesService,
  type ProductPreferencesV1,
  type SetupState,
} from '../preferences/productPreferences';
import type { PlayableFranchise } from './productCareerConfig';
import {
  ProductCommandError,
  fromRejection,
  setupError,
  toProductError,
} from './productErrors';

/** The club and person every Package F read and command is for. */
/** Presentation choices from Advanced Setup. Non-authoritative; both optional. */
export interface StartCareerOptions {
  readonly gameCastMode?: GameCastMode;
  readonly reduceMotionOverride?: boolean | null;
}

export interface ProductViewer {
  readonly organizationId: EntityId;
  readonly actorPersonId: EntityId;
}

export interface ProductSnapshot {
  readonly setup: SetupState;
  readonly preferences: ProductPreferencesV1 | null;
  /** Plain career metadata only; never the world. */
  readonly view: CareerView | null;
}

export interface ProductCommandResult {
  /** false means the kernel committed it but durable storage has not caught up yet. */
  readonly saved: boolean;
}

export interface ProductContractOfferDraft {
  readonly playerId: string;
  readonly terms: ContractTermsV1;
  readonly roleCommitment: RoleCommitment;
  readonly targetRosterStatus: RosterStatus;
  readonly priority: number;
  readonly contingencyGroupId: string | null;
  readonly supersedesOfferId?: string | null;
}

export interface ProductSessionDeps {
  readonly lifecycle: CareerLifecycle;
  readonly preferences: ProductPreferencesService;
  readonly ruleset: LeagueRulesetManifest;
  readonly seed: WorldSeedManifest;
  /**
   * How Continue finds its legal stopping point. Defaults to the sim-core read model; it
   * exists so tests can stand in a waiting decision without simulating a whole season.
   */
  readonly nextBoundary?: typeof nextMeaningfulBoundary;
}

/**
 * The single bridge between the React app and the accepted A-E architecture.
 *
 *  - It is the only normal-app module that holds the CareerLifecycle or reads
 *    `kernel.world`, and it hands the world only to pure read-model builders via `project`.
 *  - Commands are always submitted as the GM chosen at franchise selection. There is no way
 *    to name another actor.
 *  - Product preferences go to their own store and never create a command or a save.
 *  - Everything thrown to callers is a ProductCommandError (player-safe message, original
 *    detail kept in `diagnostic`).
 */
export class ProductSession {
  readonly #lifecycle: CareerLifecycle;
  readonly #preferences: ProductPreferencesService;
  readonly #config: { ruleset: LeagueRulesetManifest; seed: WorldSeedManifest };
  readonly #nextBoundary: typeof nextMeaningfulBoundary;
  readonly #listeners = new Set<() => void>();
  #storedError: string | null = null;
  #tail: Promise<unknown> = Promise.resolve();
  #snapshot: ProductSnapshot;

  constructor(deps: ProductSessionDeps) {
    this.#lifecycle = deps.lifecycle;
    this.#preferences = deps.preferences;
    this.#config = { ruleset: deps.ruleset, seed: deps.seed };
    this.#nextBoundary = deps.nextBoundary ?? nextMeaningfulBoundary;
    this.#snapshot = this.#compute();
  }

  getSnapshot = (): ProductSnapshot => this.#snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** Open storage, load the career and the stored preferences. */
  open(): Promise<void> {
    return this.#serial(async () => {
      await this.#lifecycle.open();
      await this.#loadPreferences();
    });
  }

  /** Re-read everything from storage (same as open, for a manual reload). */
  reload(): Promise<void> {
    return this.open();
  }

  selectFranchise(franchise: PlayableFranchise): Promise<void> {
    return this.#serial(() => this.#selectFranchiseNow(franchise));
  }

  updatePreferences(patch: ProductPreferencesPatch): Promise<void> {
    return this.#serial(() => this.#updatePreferencesNow(patch));
  }

  /** Create the career once a franchise is chosen. Never overwrites an existing career. */
  createCareer(): Promise<void> {
    return this.#serial(() => this.#createCareerNow());
  }

  /**
   * First-launch setup as one turn: choose the club, record the guidance mode and create
   * the career. Submits no command. The next screen is Today for every guidance mode.
   */
  startCareer(
    franchise: PlayableFranchise,
    guidanceMode: GuidanceMode,
    options: StartCareerOptions = {},
  ): Promise<void> {
    return this.#serial(async () => {
      await this.#selectFranchiseNow(franchise);
      await this.#updatePreferencesNow({
        guidanceMode,
        onboardingComplete: true,
        ...(options.gameCastMode === undefined
          ? {}
          : { gameCastMode: options.gameCastMode }),
        ...(options.reduceMotionOverride === undefined
          ? {}
          : { reduceMotionOverride: options.reduceMotionOverride }),
      });
      await this.#createCareerNow();
    });
  }
  /** Submit one authoritative command as the chosen GM. */
  submit<C extends CommandEnvelope['command']>(
    command: C,
  ): Promise<ProductCommandResult> {
    return this.#serial(() => this.#submitNow(command));
  }

  advance(days: number): Promise<ProductCommandResult> {
    return this.submit({ type: 'AdvanceDays', days });
  }

  /**
   * Where Continue may legally go next, or null until setup is ready. A pure description:
   * it neither advances time nor changes anything.
   */
  boundary(): PackageFProgressionBoundary | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      this.#nextBoundary(world, viewer, this.#config.ruleset),
    );
  }

  /**
   * Continue: advance exactly as far as the next meaningful boundary allows, as one ordinary
   * AdvanceDays command through the kernel (no second simulation path). Refuses while a
   * decision is waiting. The boundary is recomputed inside the serialized turn, so a stale
   * button press can never move time past something that appeared since it was drawn.
   */
  continue(): Promise<ProductCommandResult> {
    return this.#serial(async () => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(`continue while setup phase is ${setup.phase}`);
      const boundary = this.project((world, viewer) =>
        this.#nextBoundary(world, viewer, this.#config.ruleset),
      );
      if (boundary.maxAdvanceDays < 1)
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'DECISION_WAITING',
          message: 'A decision needs you before time can move.',
          diagnostic: `continue blocked by ${boundary.kind}: ${boundary.blockingIds.join(', ')}`,
        });
      return this.#submitNow({
        type: 'AdvanceDays',
        days: boundary.maxAdvanceDays,
      });
    });
  }

  /** The Command Center for the chosen club, or null until setup is ready. Read-only. */
  commandCenter(): PackageFCommandCenterView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildCommandCenterView(world, viewer, this.#config.ruleset),
    );
  }

  /** Knowledge-safe live GameCast projection for one viewer fixture. Read-only. */
  liveGame(fixtureId: string): PackageGLiveGameView {
    return this.project((world, viewer) =>
      buildPackageGLiveGameView(
        world,
        viewer,
        recordId(fixtureId),
        this.#config.ruleset,
      ),
    );
  }

  /** Start the authoritative live session for a due fixture. Kernel validation owns game-day readiness. */
  startLiveGame(fixtureId: string): Promise<ProductCommandResult> {
    return this.#serial(() =>
      this.#submitNow({
        type: 'StartGameSession',
        fixtureId: recordId(fixtureId),
      }),
    );
  }

  /** Advance one authoritative live-game segment for a fixture that already has an active session. */
  advanceLiveGame(fixtureId: string): Promise<ProductCommandResult> {
    return this.#serial(() => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(`advanceLiveGame while setup phase is ${setup.phase}`);
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('advanceLiveGame without a loaded kernel');
      const session = kernel.world.football.gameSessions.find(
        (row) => row.fixtureId === fixtureId && row.status === 'in_progress',
      );
      if (session === undefined)
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'LIVE_GAME_NOT_STARTED',
          message: 'This game has not started yet.',
          diagnostic: `fixture ${fixtureId} has no active game session`,
        });
      return this.#submitNow({
        type: 'AdvanceGameSession',
        sessionId: session.id,
      });
    });
  }

  /** Where the save stands, for a returning player. No time passes. */
  returningBriefing(): PackageFReturningBriefing | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildReturningBriefing(world, viewer, this.#config.ruleset),
    );
  }

  /** Club names from the public registry, for resolving ids in views. */
  organizationDirectory(): PackageFOrganizationDirectory | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildOrganizationDirectory(world, viewer),
    );
  }

  /** Knowledge-safe roster for the chosen club. */
  roster(): PackageFRosterView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFRosterView(world, viewer, this.#config.ruleset),
    );
  }

  /** The one canonical player profile, regardless of which Team surface opened it. */
  playerProfile(
    playerId: string,
    entry: PackageFProfileEntry = 'roster',
  ): PackageFPlayerProfile | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFPlayerProfile(
        world,
        viewer,
        entityId(playerId),
        { entry },
        this.#config.ruleset,
      ),
    );
  }

  /** Side-by-side facts only; the read model deliberately has no winner or composite score. */
  comparePlayers(
    leftId: string,
    rightId: string,
  ): PackageFPlayerComparison | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      comparePackageFPlayers(
        world,
        viewer,
        this.#config.ruleset,
        entityId(leftId),
        entityId(rightId),
      ),
    );
  }

  /** Efficient canonical profiles for the user's current roster; one knowledge context per read. */
  teamProfiles(
    entry: PackageFProfileEntry = 'roster',
  ): readonly PackageFPlayerProfile[] {
    if (this.#snapshot.setup.phase !== 'ready') return [];
    return this.project((world, viewer) => {
      const roster = buildPackageFRosterView(
        world,
        viewer,
        this.#config.ruleset,
      );
      const context = createPackageFPlayerContext(
        world,
        viewer,
        this.#config.ruleset,
      );
      return roster.rows.map((row) =>
        buildPackageFPlayerProfileFrom(context, row.playerId, { entry }),
      );
    });
  }

  /** Trade workspace projection. Draft content is UI-authored and remains non-authoritative. */
  tradeWorkspace(
    draft: TradePackageV1 | null,
  ): PackageFTradeWorkspaceView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFTradeWorkspace(world, viewer, this.#config.ruleset, draft),
    );
  }

  /** Contract workspace for one player; exposes only organization-safe information. */
  contractWorkspace(playerId: string): PackageFContractWorkspaceView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFContractWorkspace(
        world,
        viewer,
        entityId(playerId),
        this.#config.ruleset,
      ),
    );
  }

  /** Simultaneous-market free-agency projection for the chosen organization. */
  freeAgencyBoard(): PackageFFreeAgencyBoardView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFFreeAgencyBoard(world, viewer, this.#config.ruleset),
    );
  }

  /** Organization-scoped scouting work and boards; no latent prospect truth. */
  scoutingView(): PackageFScoutingView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFScoutingView(world, viewer),
    );
  }

  /** Current War Room context from accepted draft/scouting/front-office state. */
  warRoom(): PackageFWarRoomView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFWarRoomView(world, viewer, this.#config.ruleset),
    );
  }

  /** One season's immutable organizational draft history. */
  draftHistory(season: number): PackageFDraftHistoryView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFDraftHistory(world, viewer, season),
    );
  }

  /** Current staff, attributed beliefs and multidimensional relationships. */
  staffRoom(): PackageFStaffRoomView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFStaffRoom(world, viewer),
    );
  }

  /** Effective decision rights by category and person. */
  organizationMap(): PackageFOrganizationMapView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFOrganizationMap(world, viewer),
    );
  }

  /** Immutable role/authority history for the viewer organization. */
  staffHistory(): PackageFStaffHistoryView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFStaffHistory(world, viewer),
    );
  }

  /** Material public league facts around the current date. */
  leagueWeek(): PackageFLeagueWeekView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFLeagueWeek(world, viewer),
    );
  }

  /** Seasons that actually have retained historical material. */
  historyIndex(): PackageFHistoryIndexView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world) => buildPackageFHistoryIndex(world));
  }

  transactionHistory(
    offset: number,
    limit = 25,
  ): PackageFTransactionHistoryView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world) =>
      buildPackageFTransactionHistory(world, { offset, limit }),
    );
  }

  recordsView(): PackageFRecordsView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world) => buildPackageFRecordsView(world));
  }

  seasonHistory(season: number): PackageFSeasonHistoryView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world) => buildPackageFSeasonHistory(world, season));
  }

  rivalryHistory(
    organizationAId: string,
    organizationBId: string,
  ): PackageFRivalryHistoryView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world) =>
      buildPackageFRivalryHistory(
        world,
        entityId(organizationAId),
        entityId(organizationBId),
      ),
    );
  }

  /** Pre-kickoff legality, advice and authority for one scheduled fixture. */
  gameDay(fixtureId: string): PackageFGameDayView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) =>
      buildPackageFGameDayView(
        world,
        viewer,
        recordId(fixtureId),
        this.#config.ruleset,
      ),
    );
  }

  /** The one retained game for this fixture, if it has already resolved. */
  postgameForFixture(fixtureId: string): PackageFPostgameView | null {
    if (this.#snapshot.setup.phase !== 'ready') return null;
    return this.project((world, viewer) => {
      const game = world.football.games.find(
        (candidate) => candidate.fixtureId === fixtureId,
      );
      return game === undefined
        ? null
        : buildPackageFPostgameView(world, viewer, game.id);
    });
  }

  /**
   * Resolve exactly one due scheduled game through the accepted Package E command path.
   * Presentation methods never call this; a retained result makes a second resolution fail
   * before another command is submitted.
   */
  resolveDueGame(fixtureId: string): Promise<ProductCommandResult> {
    return this.#serial(() => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(`resolveDueGame while setup phase is ${setup.phase}`);
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('resolveDueGame without a loaded kernel');
      if (
        kernel.world.football.games.some((game) => game.fixtureId === fixtureId)
      )
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'GAME_ALREADY_RESOLVED',
          message: 'This game has already been played.',
          diagnostic: `fixture ${fixtureId} already has a retained game`,
        });
      return this.#submitNow({
        type: 'ResolveScheduledGame',
        fixtureId: recordId(fixtureId),
      });
    });
  }

  /** One real market inquiry through the accepted Package C command path. */
  marketInquiry(
    contactedOrganizationId: string,
    asset: AcquisitionAssetRef,
    direction: 'seek' | 'shop' = 'seek',
  ): Promise<ProductCommandResult> {
    return this.#serial(() => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(`marketInquiry while setup phase is ${setup.phase}`);
      return this.#submitNow({
        type: 'SubmitMarketInquiry',
        actingPersonId: setup.preferences.gmPersonId,
        organizationId: setup.preferences.organizationId,
        contactedOrganizationId,
        asset,
        direction,
      });
    });
  }

  /** Send one real trade proposal and ask the counterparty for its recorded response. */
  postTradeOffer(draft: TradePackageV1): Promise<ProductCommandResult> {
    return this.#serial(async () => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(`postTradeOffer while setup phase is ${setup.phase}`);
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('postTradeOffer without a loaded kernel');
      const ownOrg = setup.preferences.organizationId;
      if (draft.organizationAId !== ownOrg && draft.organizationBId !== ownOrg)
        throw setupError(
          'trade draft does not include the chosen organization',
        );
      const counterparty =
        draft.organizationAId === ownOrg
          ? draft.organizationBId
          : draft.organizationAId;
      const before = new Set(
        kernel.world.decisions.proposals.map((proposal) => proposal.id),
      );
      await this.#submitNow({
        type: 'SubmitProposal',
        organizationId: ownOrg,
        actingPersonId: setup.preferences.gmPersonId,
        category: 'acquisition',
        subjects: [{ kind: 'entity', id: counterparty }],
        termsType: 'trade_package_v1',
        terms: tradePackageTerms(draft),
        requiredApproverPersonIds: [],
        expiresAt: draft.validity.expiresAt,
        contingencies: {},
      });
      const proposal = kernel.world.decisions.proposals.find(
        (candidate) =>
          !before.has(candidate.id) &&
          candidate.organizationId === ownOrg &&
          candidate.authorPersonId === setup.preferences.gmPersonId &&
          candidate.termsType === 'trade_package_v1',
      );
      if (proposal === undefined)
        throw setupError('trade proposal was not recorded');
      if (proposal.state !== 'authorized')
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'APPROVAL_REQUIRED',
          message: 'This trade needs approval before it can be sent.',
          diagnostic: `trade proposal ${proposal.id} is ${proposal.state}`,
        });
      await this.#submitNow({
        type: 'PostTradeOffer',
        actingPersonId: setup.preferences.gmPersonId,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
      });
      const offer = kernel.world.market.tradeOffers
        .filter((candidate) => candidate.proposerProposalId === proposal.id)
        .sort((a, b) => b.revision - a.revision)[0];
      if (offer === undefined) throw setupError('trade offer was not recorded');
      return this.#submitNow({
        type: 'RequestTradeResponse',
        actingPersonId: setup.preferences.gmPersonId,
        offerId: offer.id,
        offerRevision: offer.revision,
      });
    });
  }

  /** Create one authorized contract proposal, then communicate that exact offer. */
  submitContractOffer(
    draft: ProductContractOfferDraft,
  ): Promise<ProductCommandResult> {
    return this.#serial(async () => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(
          `submitContractOffer while setup phase is ${setup.phase}`,
        );
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('submitContractOffer without a loaded kernel');
      const playerId = entityId(draft.playerId);
      const terms = contractOfferProposalTerms({
        playerId,
        targetRosterStatus: draft.targetRosterStatus,
        roleCommitment: draft.roleCommitment,
        terms: draft.terms,
      });
      const before = new Set(
        kernel.world.decisions.proposals.map((proposal) => proposal.id),
      );
      await this.#submitNow({
        type: 'SubmitProposal',
        organizationId: setup.preferences.organizationId,
        actingPersonId: setup.preferences.gmPersonId,
        category: 'contract',
        subjects: [{ kind: 'entity', id: playerId }],
        termsType: 'contract_offer_v1',
        terms,
        requiredApproverPersonIds: [],
        expiresAt: null,
        contingencies: {},
      });
      const proposal = kernel.world.decisions.proposals.find(
        (candidate) =>
          !before.has(candidate.id) &&
          candidate.organizationId === setup.preferences.organizationId &&
          candidate.authorPersonId === setup.preferences.gmPersonId &&
          candidate.termsType === 'contract_offer_v1',
      );
      if (proposal === undefined)
        throw setupError('contract proposal was not recorded');
      if (proposal.state !== 'authorized')
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'APPROVAL_REQUIRED',
          message: 'This contract offer needs approval before it can be sent.',
          diagnostic: `contract proposal ${proposal.id} is ${proposal.state}`,
        });
      const currentAgent = agentFor(
        kernel.world,
        playerId,
        kernel.world.simDate,
      );
      return this.#submitNow({
        type: 'SubmitContractOffer',
        organizationId: setup.preferences.organizationId,
        actingPersonId: setup.preferences.gmPersonId,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
        playerId,
        agentPersonId: currentAgent,
        terms: draft.terms,
        roleCommitment: draft.roleCommitment,
        targetRosterStatus: draft.targetRosterStatus,
        priority: draft.priority,
        contingencyGroupId: draft.contingencyGroupId,
        ...(draft.supersedesOfferId === undefined ||
        draft.supersedesOfferId === null
          ? {}
          : { supersedesOfferId: draft.supersedesOfferId }),
      });
    });
  }

  withdrawContractOffer(
    offerId: string,
    offerRevision: number,
  ): Promise<ProductCommandResult> {
    return this.#serial(() => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(
          `withdrawContractOffer while setup phase is ${setup.phase}`,
        );
      return this.#submitNow({
        type: 'WithdrawContractOffer',
        actingPersonId: setup.preferences.gmPersonId,
        offerId,
        offerRevision,
      });
    });
  }

  resolveFreeAgencyMarket(): Promise<ProductCommandResult> {
    return this.#serial(() =>
      this.#submitNow({ type: 'ResolveFreeAgencyMarket' }),
    );
  }

  commitContractSigning(
    offerId: string,
    offerRevision: number,
  ): Promise<ProductCommandResult> {
    return this.#serial(() => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(
          `commitContractSigning while setup phase is ${setup.phase}`,
        );
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('commitContractSigning without a loaded kernel');
      const offer = kernel.world.market.contractOffers.find(
        (candidate) =>
          candidate.id === offerId && candidate.revision === offerRevision,
      );
      if (offer === undefined)
        throw setupError('contract offer does not exist');
      const proposal = kernel.world.decisions.proposals
        .filter((candidate) => candidate.id === offer.organizationProposalId)
        .sort((a, b) => b.revision - a.revision)[0];
      if (proposal === undefined)
        throw setupError('authorizing contract proposal is missing');
      return this.#submitNow({
        type: 'CommitContractSigning',
        actingPersonId: setup.preferences.gmPersonId,
        offerId,
        offerRevision,
        expectedRevision: proposal.revision,
        beliefIds: [],
        evidenceClaimIds: [],
        rationale: { source: 'front_office_ui', confirmed: true },
      });
    });
  }

  /** Make the current draft selection through the existing proposal + commit path. */
  makeDraftSelection(playerId: string): Promise<ProductCommandResult> {
    return this.#serial(async () => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(
          `makeDraftSelection while setup phase is ${setup.phase}`,
        );
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('makeDraftSelection without a loaded kernel');
      const viewer: ProductViewer = {
        organizationId: setup.preferences.organizationId,
        actorPersonId: setup.preferences.gmPersonId,
      };
      const warRoom = buildPackageFWarRoomView(
        kernel.world,
        viewer,
        this.#config.ruleset,
      );
      const sessionId = warRoom.session?.sessionId ?? null;
      const pick = warRoom.currentPick;
      if (sessionId === null || pick === null)
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'DRAFT_NOT_OPEN',
          message: 'There is no draft pick waiting right now.',
          diagnostic: 'war room has no open draft session/current pick',
        });
      if (pick.organizationId !== setup.preferences.organizationId)
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'NOT_ON_CLOCK',
          message: 'Your club is not on the clock.',
          diagnostic: `current pick ${pick.pickId} belongs to ${pick.organizationId}`,
        });
      const before = new Set(
        kernel.world.decisions.proposals.map((proposal) => proposal.id),
      );
      await this.#submitNow({
        type: 'SubmitProposal',
        organizationId: setup.preferences.organizationId,
        actingPersonId: setup.preferences.gmPersonId,
        category: 'acquisition',
        subjects: [{ kind: 'entity', id: entityId(playerId) }],
        termsType: DRAFT_SELECTION_TERMS_TYPE,
        terms: draftSelectionTerms({
          sessionId,
          pickId: pick.pickId,
          playerId: entityId(playerId),
        }),
        requiredApproverPersonIds: [],
        expiresAt: null,
        contingencies: {},
      });
      const proposal = kernel.world.decisions.proposals.find(
        (candidate) =>
          !before.has(candidate.id) &&
          candidate.organizationId === setup.preferences.organizationId &&
          candidate.authorPersonId === setup.preferences.gmPersonId &&
          candidate.termsType === DRAFT_SELECTION_TERMS_TYPE,
      );
      if (proposal === undefined)
        throw setupError('draft selection proposal was not recorded');
      if (proposal.state !== 'authorized')
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'APPROVAL_REQUIRED',
          message: 'This draft pick needs approval before it can be made.',
          diagnostic: `draft proposal ${proposal.id} is ${proposal.state}`,
        });
      return this.#submitNow({
        type: 'MakeDraftSelection',
        actingPersonId: setup.preferences.gmPersonId,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
        boardRevisionId: warRoom.currentBoardRevisionId,
        rationale: { source: 'war_room_ui', confirmed: true },
      });
    });
  }

  /**
   * Release/waive one player after UI confirmation. This creates an ordinary roster proposal
   * and then commits it only if the existing authority model authorizes that proposal.
   */
  releasePlayer(playerId: string): Promise<ProductCommandResult> {
    return this.#serial(async () => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(`releasePlayer while setup phase is ${setup.phase}`);
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('releasePlayer without a loaded kernel');
      const before = new Set(
        kernel.world.decisions.proposals.map((proposal) => proposal.id),
      );
      await this.#submitNow({
        type: 'SubmitProposal',
        organizationId: setup.preferences.organizationId,
        actingPersonId: setup.preferences.gmPersonId,
        category: 'roster',
        subjects: [{ kind: 'entity', id: playerId }],
        termsType: 'release_player_v1',
        terms: { playerId },
        requiredApproverPersonIds: [],
        expiresAt: null,
        contingencies: {},
      });
      const proposal = kernel.world.decisions.proposals.find(
        (candidate) =>
          !before.has(candidate.id) &&
          candidate.organizationId === setup.preferences.organizationId &&
          candidate.authorPersonId === setup.preferences.gmPersonId &&
          candidate.termsType === 'release_player_v1',
      );
      if (proposal === undefined)
        throw setupError('release proposal was not recorded');
      if (proposal.state !== 'authorized')
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'APPROVAL_REQUIRED',
          message: 'This roster move needs approval before it can execute.',
          diagnostic: `release proposal ${proposal.id} is ${proposal.state}`,
        });
      return this.#submitNow({
        type: 'CommitReleaseProposal',
        actingPersonId: setup.preferences.gmPersonId,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
        beliefIds: [],
        evidenceClaimIds: [],
        rationale: { source: 'front_office_ui', confirmed: true },
      });
    });
  }

  /** One authoritative roster-status move, still proposal-gated and per-player validated. */
  changeRosterStatus(
    playerId: string,
    action: RosterStatusAction,
  ): Promise<ProductCommandResult> {
    return this.#serial(async () => {
      const setup = this.#snapshot.setup;
      if (setup.phase !== 'ready')
        throw setupError(
          `changeRosterStatus while setup phase is ${setup.phase}`,
        );
      const kernel = this.#lifecycle.kernel;
      if (kernel === null)
        throw setupError('changeRosterStatus without a loaded kernel');
      const before = new Set(
        kernel.world.decisions.proposals.map((proposal) => proposal.id),
      );
      await this.#submitNow({
        type: 'SubmitProposal',
        organizationId: setup.preferences.organizationId,
        actingPersonId: setup.preferences.gmPersonId,
        category: 'roster',
        subjects: [{ kind: 'entity', id: playerId }],
        termsType: 'roster_status_v1',
        terms: { playerId, action },
        requiredApproverPersonIds: [],
        expiresAt: null,
        contingencies: {},
      });
      const proposal = kernel.world.decisions.proposals.find(
        (candidate) =>
          !before.has(candidate.id) &&
          candidate.organizationId === setup.preferences.organizationId &&
          candidate.authorPersonId === setup.preferences.gmPersonId &&
          candidate.termsType === 'roster_status_v1',
      );
      if (proposal === undefined)
        throw setupError('roster-status proposal was not recorded');
      if (proposal.state !== 'authorized')
        throw new ProductCommandError({
          category: 'not_ready',
          code: 'APPROVAL_REQUIRED',
          message: 'This roster move needs approval before it can execute.',
          diagnostic: `roster proposal ${proposal.id} is ${proposal.state}`,
        });
      return this.#submitNow({
        type: 'CommitRosterStatusProposal',
        actingPersonId: setup.preferences.gmPersonId,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
        beliefIds: [],
        evidenceClaimIds: [],
        rationale: { source: 'front_office_ui', confirmed: true },
      });
    });
  }

  /** Persist anything the kernel already committed. Never creates commands. */
  flush(): Promise<void> {
    return this.#serial(() => this.#lifecycle.flush());
  }

  handleLifecycle(event: LifecycleEvent): Promise<void> {
    return this.#serial(() => this.#lifecycle.handleLifecycle(event));
  }

  /**
   * Hand the loaded world to a PURE read-model builder together with the chosen viewer.
   * Builders live in sim-core and must be knowledge-safe; this is the only world access in
   * the app. Fails closed until setup is ready.
   */
  project<T>(build: (world: FootballWorld, viewer: ProductViewer) => T): T {
    const setup = this.#snapshot.setup;
    const kernel = this.#lifecycle.kernel;
    if (setup.phase !== 'ready' || kernel === null)
      throw setupError(`project while setup phase is ${setup.phase}`);
    return build(kernel.world, {
      organizationId: setup.preferences.organizationId,
      actorPersonId: setup.preferences.gmPersonId,
    });
  }

  /** Developer diagnostics: re-verify the saved career and replay without repairing. */
  async verifySavedState(): Promise<{
    readonly save: DiagnosticLine;
    readonly replay: DiagnosticLine;
  }> {
    await this.#lifecycle.flush().catch(() => undefined);
    return {
      save: await verifySavedCareer(this.#lifecycle, this.#config),
      replay: await verifySavedReplay(this.#lifecycle, this.#config),
    };
  }

  async #selectFranchiseNow(franchise: PlayableFranchise): Promise<void> {
    try {
      await this.#preferences.selectFranchise(franchise, {
        status: this.#lifecycle.view().status,
        world: this.#lifecycle.kernel?.world ?? null,
      });
    } catch (error) {
      throw this.#preferenceError(error);
    }
  }

  async #updatePreferencesNow(patch: ProductPreferencesPatch): Promise<void> {
    try {
      await this.#preferences.update(patch);
    } catch (error) {
      throw this.#preferenceError(error);
    }
  }

  async #createCareerNow(): Promise<void> {
    // Recomputed (not the published snapshot) so a choice made earlier in this same turn counts.
    const setup = this.#compute().setup;
    if (setup.phase !== 'career_required')
      throw setup.phase === 'ready'
        ? new ProductCommandError({
            category: 'not_ready',
            code: 'CAREER_EXISTS',
            message: 'A career already exists.',
            diagnostic: 'createCareer called while setup phase is ready',
          })
        : setupError(`createCareer while setup phase is ${setup.phase}`);
    await this.#lifecycle.createCareer();
  }

  /** Submit as the chosen GM. Callers must already hold the serial turn. */
  async #submitNow<C extends CommandEnvelope['command']>(
    command: C,
  ): Promise<ProductCommandResult> {
    const setup = this.#snapshot.setup;
    if (setup.phase !== 'ready')
      throw setupError(`submit while setup phase is ${setup.phase}`);
    const actor: ActorRef = {
      kind: 'human_gm',
      id: setup.preferences.gmPersonId,
    };
    const result = await this.#lifecycle.submit(actor, command);
    if (!result.ok) throw fromRejection(result.rejection);
    return { saved: result.saved };
  }

  async #loadPreferences(): Promise<void> {
    this.#storedError = null;
    try {
      await this.#preferences.load();
    } catch (error) {
      this.#storedError =
        error instanceof Error ? error.message : String(error);
    }
  }

  #preferenceError(error: unknown): ProductCommandError {
    if (error instanceof ProductPreferencesError)
      return new ProductCommandError({
        category: 'setup',
        code: 'PREFERENCES_REJECTED',
        message: error.message,
        diagnostic: `${error.name}: ${error.message}`,
      });
    return toProductError(error);
  }

  #compute(): ProductSnapshot {
    const view = this.#lifecycle.view();
    const hasView = view.status !== 'closed';
    return Object.freeze({
      setup: evaluateSetup({
        preferences: this.#preferences.current,
        storedError: this.#storedError,
        career: hasView
          ? {
              status: view.status,
              world: this.#lifecycle.kernel?.world ?? null,
            }
          : null,
      }),
      preferences: this.#preferences.current,
      view: hasView ? view : null,
    });
  }

  #publish(): void {
    this.#snapshot = this.#compute();
    this.#listeners.forEach((listener) => listener());
  }

  /** One mutation at a time, in call order; always republishes; always product errors. */
  #serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#tail.then(async () => {
      try {
        return await work();
      } catch (error) {
        throw toProductError(error);
      } finally {
        this.#publish();
      }
    });
    this.#tail = run.catch(() => undefined);
    return run;
  }
}
