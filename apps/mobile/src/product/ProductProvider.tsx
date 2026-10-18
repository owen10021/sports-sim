import type {
  CommandEnvelope,
  PackageFProgressionBoundary,
} from '@sport-sim/sim-core';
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
import { AppState } from 'react-native';
import type { DiagnosticLine } from '../diagnostics/careerDiagnostics';
import { CareerLifecycle, type CareerView } from '../lifecycle/careerLifecycle';
import { ExpoSqliteDatabase } from '../persistence/expoSqliteDatabase';
import { SqliteCareerStore } from '../persistence/sqliteCareerStore';
import { platformIdSource } from '../platform/idSource';
import {
  ProductPreferencesService,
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
import { ProductSession, type ProductCommandResult } from './ProductSession';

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
  /** Where Continue may legally go next; null until setup is ready. Read-only. */
  readonly boundary: PackageFProgressionBoundary | null;
  advance(days: number): Promise<ProductCommandResult | undefined>;
  /** Advance to the next meaningful boundary as one ordinary command. */
  continueToBoundary(): Promise<ProductCommandResult | undefined>;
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

/** A boundary that cannot be read just leaves Continue unavailable; setup repair covers the cause. */
const boundaryOf = (
  session: ProductSession,
): PackageFProgressionBoundary | null => {
  try {
    return session.boundary();
  } catch {
    return null;
  }
};

const openSession = async (): Promise<ProductSession> => {
  const db = await ExpoSqliteDatabase.open(PACKAGE_F_PRODUCT_DATABASE);
  const session = new ProductSession({
    lifecycle: new CareerLifecycle({
      store: new SqliteCareerStore(db),
      ruleset: PACKAGE_F_CAREER_RULESET,
      seed: PACKAGE_F_CAREER_SEED,
      idSource: platformIdSource,
    }),
    preferences: new ProductPreferencesService(
      new SqliteProductPreferencesStore(db),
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
      clearError: () => undefined,
      selectFranchise: async () => undefined,
      updatePreferences: async () => undefined,
      create: async () => undefined,
      advance: async () => undefined,
      continueToBoundary: async () => undefined,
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

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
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
      boundary: boundaryOf(session),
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
      advance: (days) => run(() => session.advance(days)),
      continueToBoundary: () => run(() => session.continueToBoundary()),
      submit: (command) => run(() => session.submit(command)),
      reload: async () => {
        await run(() => session.reload());
      },
      verifySavedState: async () =>
        (await run(() => session.verifySavedState())) ?? null,
    }),
    [snapshot, busyCount, error, run, session],
  );

  return (
    <ProductContext.Provider value={api}>{children}</ProductContext.Provider>
  );
}
