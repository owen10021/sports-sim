import type {
  AcquisitionAssetRef,
  CommandEnvelope,
  PackageFCommandCenterView,
  PackageFOrganizationDirectory,
  PackageFProgressionBoundary,
  PackageFReturningBriefing,
  PackageFRosterView,
  PackageFPlayerProfile,
  PackageFPlayerComparison,
  PackageFProfileEntry,
  PackageFTradeWorkspaceView,
  PackageFContractWorkspaceView,
  PackageFFreeAgencyBoardView,
  PackageFScoutingView,
  PackageFWarRoomView,
  PackageFDraftHistoryView,
  PackageFStaffRoomView,
  PackageFOrganizationMapView,
  PackageFStaffHistoryView,
  PackageFLeagueWeekView,
  PackageFHistoryIndexView,
  PackageFTransactionHistoryView,
  PackageFRecordsView,
  PackageFSeasonHistoryView,
  PackageFRivalryHistoryView,
  PackageFGameDayView,
  PackageFPostgameView,
  RosterStatusAction,
  TradePackageV1,
} from '@sport-sim/sim-core';
import { MemoryCareerStore } from '@sport-sim/sim-core';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import type { DiagnosticLine } from '../diagnostics/careerDiagnostics';
import { CareerLifecycle, type CareerView } from '../lifecycle/careerLifecycle';
import { ExpoSqliteDatabase } from '../persistence/expoSqliteDatabase';
import { SqliteCareerStore } from '../persistence/sqliteCareerStore';
import { platformIdSource } from '../platform/idSource';
import {
  MemoryProductPreferencesStore,
  ProductPreferencesService,
  type GuidanceMode,
  type ProductPreferencesPatch,
  type ProductPreferencesV1,
  type SetupState,
} from '../preferences/productPreferences';
import { SqliteProductPreferencesStore } from '../preferences/sqliteProductPreferencesStore';
import {
  PACKAGE_F_CAREER_RULESET,
  PACKAGE_F_CAREER_SEED,
  PACKAGE_F_PRODUCT_DATABASE,
  type PlayableFranchise,
} from './productCareerConfig';
import {
  toErrorView,
  toProductError,
  type ProductErrorView,
} from './productErrors';
import {
  ProductSession,
  type ProductCommandResult,
  type ProductContractOfferDraft,
  type StartCareerOptions,
} from './ProductSession';

/**
 * Everything a screen may use. No lifecycle, no kernel, no world: later tasks add typed,
 * knowledge-safe read methods here. Methods never reject; failures arrive as `error`.
 */
export interface ProductApi {
  readonly ready: boolean;
  readonly busy: boolean;
  readonly setup: SetupState;
  readonly preferences: ProductPreferencesV1 | null;
  /** Plain career metadata (status, date, revision, save state). */
  readonly view: CareerView | null;
  /** Player-safe; diagnostic detail is not exposed here. */
  readonly error: ProductErrorView | null;
  clearError(): void;
  selectFranchise(franchise: PlayableFranchise): Promise<void>;
  updatePreferences(patch: ProductPreferencesPatch): Promise<void>;
  create(franchise?: PlayableFranchise): Promise<void>;
  /** First-launch setup: choose the club, record guidance, create the career. No command. */
  startCareer(
    franchise: PlayableFranchise,
    guidanceMode: GuidanceMode,
    options?: StartCareerOptions,
  ): Promise<void>;
  /** Where Continue may legally go next; null until setup is ready. Read-only. */
  readonly boundary: PackageFProgressionBoundary | null;
  /** The Command Center for the chosen club; null until setup is ready. Read-only. */
  readonly commandCenter: PackageFCommandCenterView | null;
  /** Where the save stands, for a returning player; null until ready. Read-only. */
  readonly briefing: PackageFReturningBriefing | null;
  /** Club names from the public registry; null until ready. */
  readonly directory: PackageFOrganizationDirectory | null;
  /** Knowledge-safe team roster; null until ready. */
  readonly roster: PackageFRosterView | null;
  playerProfile(
    playerId: string,
    entry?: PackageFProfileEntry,
  ): PackageFPlayerProfile | null;
  comparePlayers(
    leftId: string,
    rightId: string,
  ): PackageFPlayerComparison | null;
  teamProfiles(entry?: PackageFProfileEntry): readonly PackageFPlayerProfile[];
  tradeWorkspace(
    draft: TradePackageV1 | null,
  ): PackageFTradeWorkspaceView | null;
  contractWorkspace(playerId: string): PackageFContractWorkspaceView | null;
  freeAgencyBoard(): PackageFFreeAgencyBoardView | null;
  scoutingView(): PackageFScoutingView | null;
  warRoom(): PackageFWarRoomView | null;
  draftHistory(season: number): PackageFDraftHistoryView | null;
  staffRoom(): PackageFStaffRoomView | null;
  organizationMap(): PackageFOrganizationMapView | null;
  staffHistory(): PackageFStaffHistoryView | null;
  leagueWeek(): PackageFLeagueWeekView | null;
  historyIndex(): PackageFHistoryIndexView | null;
  transactionHistory(
    offset: number,
    limit?: number,
  ): PackageFTransactionHistoryView | null;
  recordsView(): PackageFRecordsView | null;
  seasonHistory(season: number): PackageFSeasonHistoryView | null;
  rivalryHistory(
    organizationAId: string,
    organizationBId: string,
  ): PackageFRivalryHistoryView | null;
  gameDay(fixtureId: string): PackageFGameDayView | null;
  postgameForFixture(fixtureId: string): PackageFPostgameView | null;
  resolveDueGame(fixtureId: string): Promise<ProductCommandResult | undefined>;
  makeDraftSelection(
    playerId: string,
  ): Promise<ProductCommandResult | undefined>;
  marketInquiry(
    contactedOrganizationId: string,
    asset: AcquisitionAssetRef,
    direction?: 'seek' | 'shop',
  ): Promise<ProductCommandResult | undefined>;
  postTradeOffer(
    draft: TradePackageV1,
  ): Promise<ProductCommandResult | undefined>;
  submitContractOffer(
    draft: ProductContractOfferDraft,
  ): Promise<ProductCommandResult | undefined>;
  withdrawContractOffer(
    offerId: string,
    offerRevision: number,
  ): Promise<ProductCommandResult | undefined>;
  resolveFreeAgencyMarket(): Promise<ProductCommandResult | undefined>;
  commitContractSigning(
    offerId: string,
    offerRevision: number,
  ): Promise<ProductCommandResult | undefined>;
  releasePlayer(playerId: string): Promise<ProductCommandResult | undefined>;
  changeRosterStatus(
    playerId: string,
    action: RosterStatusAction,
  ): Promise<ProductCommandResult | undefined>;
  /** Counts returns to the foreground, so a screen can offer the briefing again. */
  readonly resumeToken: number;
  advance(days: number): Promise<ProductCommandResult | undefined>;
  /** Advance to the next meaningful boundary as one ordinary command. */
  continue(): Promise<ProductCommandResult | undefined>;
  submit<C extends CommandEnvelope['command']>(
    command: C,
  ): Promise<ProductCommandResult | undefined>;
  reload(): Promise<void>;
  verifySavedState(): Promise<{
    readonly save: DiagnosticLine;
    readonly replay: DiagnosticLine;
  } | null>;
}

const NOT_OPEN_SETUP: SetupState = { phase: 'loading' };

const ProductContext = createContext<ProductApi | null>(null);

export const useProduct = (): ProductApi => {
  const api = useContext(ProductContext);
  if (api === null)
    throw new Error('useProduct must be used inside <ProductProvider>');
  return api;
};

/**
 * A read that cannot be produced just leaves that surface unavailable (Continue disabled,
 * section empty); setup repair covers the cause. Reads never throw into render.
 */
const safely = <T,>(read: () => T | null): T | null => {
  try {
    return read();
  } catch {
    return null;
  }
};

const openSession = async (): Promise<ProductSession> => {
  // Web exists only as a deterministic visual-QA target. Keep device persistence on SQLite,
  // while browser captures use the same authoritative kernel through in-memory stores.
  const db =
    Platform.OS === 'web'
      ? null
      : await ExpoSqliteDatabase.open(PACKAGE_F_PRODUCT_DATABASE);
  const session = new ProductSession({
    lifecycle: new CareerLifecycle({
      store: db === null ? new MemoryCareerStore() : new SqliteCareerStore(db),
      ruleset: PACKAGE_F_CAREER_RULESET,
      seed: PACKAGE_F_CAREER_SEED,
      idSource: platformIdSource,
    }),
    preferences: new ProductPreferencesService(
      db === null
        ? new MemoryProductPreferencesStore()
        : new SqliteProductPreferencesStore(db),
    ),
    ruleset: PACKAGE_F_CAREER_RULESET,
    seed: PACKAGE_F_CAREER_SEED,
  });
  await session.open();
  return session;
};

/** Owns the single ProductSession for the app. */
export function ProductProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ProductSession | null>(null);
  const [openError, setOpenError] = useState<ProductErrorView | null>(null);

  useEffect(() => {
    let cancelled = false;
    openSession().then(
      (opened) => {
        if (!cancelled) setSession(opened);
      },
      (error: unknown) => {
        if (!cancelled) setOpenError(toErrorView(toProductError(error)));
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const notOpen = useMemo<ProductApi>(
    () => ({
      ready: false,
      busy: false,
      setup: NOT_OPEN_SETUP,
      preferences: null,
      view: null,
      error: openError,
      boundary: null,
      commandCenter: null,
      briefing: null,
      directory: null,
      roster: null,
      playerProfile: () => null,
      comparePlayers: () => null,
      teamProfiles: () => [],
      tradeWorkspace: () => null,
      contractWorkspace: () => null,
      freeAgencyBoard: () => null,
      scoutingView: () => null,
      warRoom: () => null,
      draftHistory: () => null,
      staffRoom: () => null,
      organizationMap: () => null,
      staffHistory: () => null,
      leagueWeek: () => null,
      historyIndex: () => null,
      transactionHistory: () => null,
      recordsView: () => null,
      seasonHistory: () => null,
      rivalryHistory: () => null,
      gameDay: () => null,
      postgameForFixture: () => null,
      resolveDueGame: async () => undefined,
      makeDraftSelection: async () => undefined,
      marketInquiry: async () => undefined,
      postTradeOffer: async () => undefined,
      submitContractOffer: async () => undefined,
      withdrawContractOffer: async () => undefined,
      resolveFreeAgencyMarket: async () => undefined,
      commitContractSigning: async () => undefined,
      releasePlayer: async () => undefined,
      changeRosterStatus: async () => undefined,
      resumeToken: 0,
      clearError: () => undefined,
      selectFranchise: async () => undefined,
      updatePreferences: async () => undefined,
      create: async () => undefined,
      startCareer: async () => undefined,
      advance: async () => undefined,
      continue: async () => undefined,
      submit: async () => undefined,
      reload: async () => undefined,
      verifySavedState: async () => null,
    }),
    [openError],
  );

  return session === null ? (
    <ProductContext.Provider value={notOpen}>
      {children}
    </ProductContext.Provider>
  ) : (
    <OpenProduct session={session}>{children}</OpenProduct>
  );
}

function OpenProduct({
  session,
  children,
}: {
  session: ProductSession;
  children: ReactNode;
}) {
  const snapshot = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );
  const [busyCount, setBusyCount] = useState(0);
  const [error, setError] = useState<ProductErrorView | null>(null);
  const [resumeToken, setResumeToken] = useState(0);

  useEffect(() => {
    let previous: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && previous !== 'active')
        setResumeToken((n) => n + 1);
      previous = state;
      if (state === 'active' || state === 'inactive' || state === 'background')
        void session.handleLifecycle(state).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [session]);

  const run = useCallback(
    async <T,>(work: () => Promise<T>): Promise<T | undefined> => {
      setBusyCount((n) => n + 1);
      setError(null);
      try {
        return await work();
      } catch (e) {
        setError(toErrorView(toProductError(e)));
        return undefined;
      } finally {
        setBusyCount((n) => n - 1);
      }
    },
    [],
  );

  const api = useMemo<ProductApi>(
    () => ({
      ready: snapshot.view !== null,
      busy: busyCount > 0,
      setup: snapshot.setup,
      preferences: snapshot.preferences,
      view: snapshot.view,
      error,
      boundary: safely(() => session.boundary()),
      commandCenter: safely(() => session.commandCenter()),
      briefing: safely(() => session.returningBriefing()),
      directory: safely(() => session.organizationDirectory()),
      roster: safely(() => session.roster()),
      playerProfile: (playerId, entry) =>
        safely(() => session.playerProfile(playerId, entry)),
      comparePlayers: (leftId, rightId) =>
        safely(() => session.comparePlayers(leftId, rightId)),
      teamProfiles: (entry) => safely(() => session.teamProfiles(entry)) ?? [],
      tradeWorkspace: (draft) => safely(() => session.tradeWorkspace(draft)),
      contractWorkspace: (playerId) =>
        safely(() => session.contractWorkspace(playerId)),
      freeAgencyBoard: () => safely(() => session.freeAgencyBoard()),
      scoutingView: () => safely(() => session.scoutingView()),
      warRoom: () => safely(() => session.warRoom()),
      draftHistory: (season) => safely(() => session.draftHistory(season)),
      staffRoom: () => safely(() => session.staffRoom()),
      organizationMap: () => safely(() => session.organizationMap()),
      staffHistory: () => safely(() => session.staffHistory()),
      leagueWeek: () => safely(() => session.leagueWeek()),
      historyIndex: () => safely(() => session.historyIndex()),
      transactionHistory: (offset, limit) =>
        safely(() => session.transactionHistory(offset, limit)),
      recordsView: () => safely(() => session.recordsView()),
      seasonHistory: (season) => safely(() => session.seasonHistory(season)),
      rivalryHistory: (organizationAId, organizationBId) =>
        safely(() => session.rivalryHistory(organizationAId, organizationBId)),
      gameDay: (fixtureId) => safely(() => session.gameDay(fixtureId)),
      postgameForFixture: (fixtureId) =>
        safely(() => session.postgameForFixture(fixtureId)),
      resolveDueGame: (fixtureId) =>
        run(() => session.resolveDueGame(fixtureId)),
      makeDraftSelection: (playerId) =>
        run(() => session.makeDraftSelection(playerId)),
      marketInquiry: (contactedOrganizationId, asset, direction) =>
        run(() =>
          session.marketInquiry(contactedOrganizationId, asset, direction),
        ),
      postTradeOffer: (draft) => run(() => session.postTradeOffer(draft)),
      submitContractOffer: (draft) =>
        run(() => session.submitContractOffer(draft)),
      withdrawContractOffer: (offerId, offerRevision) =>
        run(() => session.withdrawContractOffer(offerId, offerRevision)),
      resolveFreeAgencyMarket: () =>
        run(() => session.resolveFreeAgencyMarket()),
      commitContractSigning: (offerId, offerRevision) =>
        run(() => session.commitContractSigning(offerId, offerRevision)),
      releasePlayer: (playerId) => run(() => session.releasePlayer(playerId)),
      changeRosterStatus: (playerId, action) =>
        run(() => session.changeRosterStatus(playerId, action)),
      resumeToken,
      clearError: () => setError(null),
      selectFranchise: async (franchise) => {
        await run(() => session.selectFranchise(franchise));
      },
      updatePreferences: async (patch) => {
        await run(() => session.updatePreferences(patch));
      },
      create: async (franchise) => {
        await run(async () => {
          const chosen = session.getSnapshot().preferences;
          if (
            franchise !== undefined &&
            (chosen === null ||
              chosen.organizationId !== franchise.organizationId ||
              chosen.gmPersonId !== franchise.gmPersonId)
          )
            await session.selectFranchise(franchise);
          await session.createCareer();
        });
      },
      startCareer: async (franchise, guidanceMode, options) => {
        await run(() => session.startCareer(franchise, guidanceMode, options));
      },
      advance: (days) => run(() => session.advance(days)),
      continue: () => run(() => session.continue()),
      submit: (command) => run(() => session.submit(command)),
      reload: async () => {
        await run(() => session.reload());
      },
      verifySavedState: async () =>
        (await run(() => session.verifySavedState())) ?? null,
    }),
    [snapshot, busyCount, error, resumeToken, run, session],
  );

  return (
    <ProductContext.Provider value={api}>{children}</ProductContext.Provider>
  );
}
