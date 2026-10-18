import type {
  ActorRef,
  CommandEnvelope,
  EntityId,
  FootballWorld,
  LeagueRulesetManifest,
  WorldSeedManifest,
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

export interface ProductSessionDeps {
  readonly lifecycle: CareerLifecycle;
  readonly preferences: ProductPreferencesService;
  readonly ruleset: LeagueRulesetManifest;
  readonly seed: WorldSeedManifest;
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
  readonly #listeners = new Set<() => void>();
  #storedError: string | null = null;
  #tail: Promise<unknown> = Promise.resolve();
  #snapshot: ProductSnapshot;

  constructor(deps: ProductSessionDeps) {
    this.#lifecycle = deps.lifecycle;
    this.#preferences = deps.preferences;
    this.#config = { ruleset: deps.ruleset, seed: deps.seed };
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
    return this.#serial(async () => {
      try {
        await this.#preferences.selectFranchise(franchise, {
          status: this.#lifecycle.view().status,
          world: this.#lifecycle.kernel?.world ?? null,
        });
      } catch (error) {
        throw this.#preferenceError(error);
      }
    });
  }

  updatePreferences(patch: ProductPreferencesPatch): Promise<void> {
    return this.#serial(async () => {
      try {
        await this.#preferences.update(patch);
      } catch (error) {
        throw this.#preferenceError(error);
      }
    });
  }

  /** Create the career once a franchise is chosen. Never overwrites an existing career. */
  createCareer(): Promise<void> {
    return this.#serial(async () => {
      const setup = this.#snapshot.setup;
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
    });
  }

  /** Submit one authoritative command as the chosen GM. */
  submit<C extends CommandEnvelope['command']>(
    command: C,
  ): Promise<ProductCommandResult> {
    return this.#serial(async () => {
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
    });
  }

  advance(days: number): Promise<ProductCommandResult> {
    return this.submit({ type: 'AdvanceDays', days });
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
