import type { ActorRef, FootballWorld } from '@sport-sim/sim-core';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import {
  verifySavedCareer,
  verifySavedReplay,
  type DiagnosticLine,
} from '../diagnostics/careerDiagnostics';
import { ExpoSqliteDatabase } from '../persistence/expoSqliteDatabase';
import { SqliteCareerStore } from '../persistence/sqliteCareerStore';
import { platformIdSource } from '../platform/idSource';
import {
  PACKAGE_F_CAREER_RULESET,
  PACKAGE_F_CAREER_SEED,
  PACKAGE_F_PLAYABLE_FRANCHISES,
  PACKAGE_F_PRODUCT_DATABASE,
  type PlayableFranchise,
} from '../product/productCareerConfig';
import {
  ProductPreferencesService,
  evaluateSetup,
  type ProductPreferencesPatch,
  type ProductPreferencesV1,
  type SetupState,
} from '../preferences/productPreferences';
import { SqliteProductPreferencesStore } from '../preferences/sqliteProductPreferencesStore';
import { CareerLifecycle, type CareerView } from './careerLifecycle';

export interface CareerApi {
  /** Franchise / onboarding gate. Fails closed to `repair`; never switches organizations. */
  readonly setup: SetupState;
  readonly preferences: ProductPreferencesV1 | null;
  selectFranchise(franchise: PlayableFranchise): Promise<void>;
  updatePreferences(patch: ProductPreferencesPatch): Promise<void>;
  readonly ready: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly view: CareerView | null;
  create(franchise?: PlayableFranchise): Promise<void>;
  advance(days: number, actor?: ActorRef): Promise<void>;
  verifySavedState(): Promise<{
    readonly save: DiagnosticLine;
    readonly replay: DiagnosticLine;
  } | null>;
  reload(): Promise<void>;
}

const CareerContext = createContext<CareerApi | null>(null);

export const useCareer = (): CareerApi => {
  const api = useContext(CareerContext);
  if (api === null)
    throw new Error('useCareer must be used inside <CareerProvider>');
  return api;
};

/** Owns the single CareerLifecycle for the app and forwards AppState changes to it. */
export function CareerProvider({ children }: { children: ReactNode }) {
  const lifeRef = useRef<CareerLifecycle | null>(null);
  const prefsRef = useRef<ProductPreferencesService | null>(null);
  const [preferences, setPreferences] = useState<ProductPreferencesV1 | null>(
    null,
  );
  const [storedError, setStoredError] = useState<string | null>(null);
  const [view, setView] = useState<CareerView | null>(null);
  const [world, setWorld] = useState<FootballWorld | null>(null);
  const [busy, setBusy] = useState(false);

  /** Publish the lifecycle's current view and loaded world together, outside render. */
  const publish = useCallback((life: CareerLifecycle) => {
    setView(life.view());
    setWorld(life.kernel?.world ?? null);
  }, []);
  const [error, setError] = useState<string | null>(null);

  const guarded = useCallback(
    async (work: (life: CareerLifecycle) => Promise<void>) => {
      const life = lifeRef.current;
      if (life === null) return;
      setBusy(true);
      setError(null);
      try {
        await work(life);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        publish(life);
        setBusy(false);
      }
    },
    [publish],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const db = await ExpoSqliteDatabase.open(PACKAGE_F_PRODUCT_DATABASE);
        const life = new CareerLifecycle({
          store: new SqliteCareerStore(db),
          ruleset: PACKAGE_F_CAREER_RULESET,
          seed: PACKAGE_F_CAREER_SEED,
          idSource: platformIdSource,
        });
        await life.open();
        const prefs = new ProductPreferencesService(
          new SqliteProductPreferencesStore(db),
        );
        let loadedPreferences: ProductPreferencesV1 | null = null;
        let loadError: string | null = null;
        try {
          loadedPreferences = await prefs.load();
        } catch (e) {
          loadError = e instanceof Error ? e.message : String(e);
        }
        if (cancelled) return;
        lifeRef.current = life;
        prefsRef.current = prefs;
        setPreferences(loadedPreferences);
        setStoredError(loadError);
        publish(life);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    const subscription = AppState.addEventListener('change', (state) => {
      const life = lifeRef.current;
      if (life === null) return;
      if (
        state === 'active' ||
        state === 'inactive' ||
        state === 'background'
      ) {
        void life.handleLifecycle(state).then(() => publish(life));
      }
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [publish]);

  const setup = useMemo<SetupState>(
    () =>
      evaluateSetup({
        preferences,
        storedError,
        career: view === null ? null : { status: view.status, world },
      }),
    [preferences, storedError, view, world],
  );

  const selectFranchise = useCallback(async (franchise: PlayableFranchise) => {
    const prefs = prefsRef.current;
    if (prefs === null) throw new Error('Product settings are not ready');
    const life = lifeRef.current;
    const current = life?.view();
    const next = await prefs.selectFranchise(franchise, {
      status: current?.status ?? 'closed',
      world: life?.kernel?.world ?? null,
    });
    setPreferences(next);
  }, []);

  const updatePreferences = useCallback(
    async (patch: ProductPreferencesPatch) => {
      const prefs = prefsRef.current;
      if (prefs === null) throw new Error('Product settings are not ready');
      setPreferences(await prefs.update(patch));
    },
    [],
  );

  const api = useMemo<CareerApi>(
    () => ({
      setup,
      preferences,
      selectFranchise,
      updatePreferences,
      ready: view !== null,
      busy,
      error,
      view,
      create: (franchise?: PlayableFranchise) =>
        guarded(async (life) => {
          const configured =
            franchise !== undefined &&
            PACKAGE_F_PLAYABLE_FRANCHISES.some(
              (candidate) =>
                candidate.organizationId === franchise.organizationId &&
                candidate.gmPersonId === franchise.gmPersonId,
            );
          if (!configured)
            throw new Error(
              'Select a Package F franchise before creating a product career',
            );
          const prefs = prefsRef.current;
          if (prefs === null) throw new Error('Product settings are not ready');
          const stored = prefs.current;
          if (
            stored === null ||
            stored.organizationId !== franchise.organizationId ||
            stored.gmPersonId !== franchise.gmPersonId
          )
            setPreferences(
              await prefs.selectFranchise(franchise, {
                status: life.view().status,
                world: life.kernel?.world ?? null,
              }),
            );
          await life.createCareer();
        }),
      advance: (days: number, actor?: ActorRef) =>
        guarded(async (life) => {
          const configuredActor =
            actor !== undefined &&
            actor.kind === 'human_gm' &&
            PACKAGE_F_PLAYABLE_FRANCHISES.some(
              (franchise) => franchise.gmPersonId === actor.id,
            );
          if (!configuredActor)
            throw new Error(
              'Select a Package F franchise before advancing the product career',
            );
          const result = await life.advance(days, actor);
          if (!result.ok) throw new Error(`Rejected: ${result.rejection.code}`);
          if (!result.saved)
            throw new Error(
              `Committed but not saved yet: ${result.saveError ?? 'unknown'}`,
            );
        }),
      verifySavedState: async () => {
        const life = lifeRef.current;
        if (life === null) return null;
        await life.flush().catch(() => undefined);
        return {
          save: await verifySavedCareer(life),
          replay: await verifySavedReplay(life),
        };
      },
      reload: () => guarded(async (life) => void (await life.open())),
    }),
    [
      setup,
      preferences,
      selectFranchise,
      updatePreferences,
      view,
      busy,
      error,
      guarded,
    ],
  );

  return (
    <CareerContext.Provider value={api}>{children}</CareerContext.Provider>
  );
}
