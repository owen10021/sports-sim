import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MemoryCareerStore,
  entityId,
  worldId,
  type CareerSnapshot,
  type CareerStore,
  type CommitRecord,
  type HistorySlice,
  type RecoveryReport,
} from '@sport-sim/sim-core';
import { CareerLifecycle } from '../src/lifecycle/careerLifecycle';
import { SqliteCareerStore } from '../src/persistence/sqliteCareerStore';
import {
  GAME_CAST_MODES,
  GUIDANCE_MODES,
  MemoryProductPreferencesStore,
  ProductPreferencesError,
  ProductPreferencesService,
  defaultPreferencesFor,
  evaluateSetup,
  parseProductPreferences,
  type ProductPreferencesV1,
} from '../src/preferences/productPreferences';
import { SqliteProductPreferencesStore } from '../src/preferences/sqliteProductPreferencesStore';
import {
  PACKAGE_F_CAREER_RULESET,
  PACKAGE_F_CAREER_SEED,
  PACKAGE_F_PLAYABLE_FRANCHISES,
} from '../src/product/productCareerConfig';
import { NodeSqliteDatabase } from './support/nodeSqliteDatabase';

const NORTHFIELD = PACKAGE_F_PLAYABLE_FRANCHISES[0]!;
const SOUTHPORT = PACKAGE_F_PLAYABLE_FRANCHISES[1]!;

const valid = (
  over: Partial<ProductPreferencesV1> = {},
): ProductPreferencesV1 => ({
  ...defaultPreferencesFor(NORTHFIELD),
  ...over,
});

class ObservedStore implements CareerStore {
  saveCalls = 0;
  constructor(readonly inner: CareerStore) {}
  initialize = () => this.inner.initialize();
  async saveCommit(commit: CommitRecord): Promise<void> {
    this.saveCalls += 1;
    await this.inner.saveCommit(commit);
  }
  loadLatest = (): Promise<CareerSnapshot | null> => this.inner.loadLatest();
  listVerifiedSnapshots = () => this.inner.listVerifiedSnapshots();
  loadHistorySince = (r: number): Promise<HistorySlice> =>
    this.inner.loadHistorySince(r);
  markRecovery = (r: RecoveryReport, s?: CareerSnapshot) =>
    this.inner.markRecovery(r, s);
  loadRecoveryLog = () => this.inner.loadRecoveryLog();
}

const lifecycleOn = (store: CareerStore) =>
  new CareerLifecycle({
    store,
    ruleset: PACKAGE_F_CAREER_RULESET,
    seed: PACKAGE_F_CAREER_SEED,
    idSource: { newWorldId: () => worldId('world-prefs-test') },
  });

describe('parseProductPreferences', () => {
  it('accepts exactly the V1 shape', () => {
    expect(parseProductPreferences(valid())).toEqual(valid());
    expect(
      parseProductPreferences(
        valid({ guidanceMode: 'veteran', reduceMotionOverride: true }),
      ),
    ).toMatchObject({ guidanceMode: 'veteran', reduceMotionOverride: true });
  });

  it('rejects any schema deviation instead of repairing it', () => {
    const good = valid();
    const bad: unknown[] = [
      null,
      'text',
      [],
      { ...good, schemaVersion: 2 },
      { ...good, schemaVersion: undefined },
      { ...good, guidanceMode: 'expert' },
      { ...good, gameCastMode: 'cinematic' },
      { ...good, onboardingComplete: 'yes' },
      { ...good, reduceMotionOverride: 'on' },
      { ...good, organizationId: 'org-nowhere' },
      // a real organization paired with another organization's GM
      { ...good, gmPersonId: SOUTHPORT.gmPersonId },
      { ...good, extra: 1 },
      { ...good, teamOvr: 90 },
    ];
    bad.forEach((value) =>
      expect(() => parseProductPreferences(value)).toThrow(
        ProductPreferencesError,
      ),
    );
    const { guidanceMode: _omitted, ...missing } = good;
    expect(() => parseProductPreferences(missing)).toThrow(
      ProductPreferencesError,
    );
  });

  it('names every guidance and GameCast mode the product supports', () => {
    expect(GUIDANCE_MODES).toEqual(['guided', 'light', 'veteran']);
    expect(GAME_CAST_MODES).toEqual(['fast_sim', 'condensed', 'full']);
  });
});

describe('SqliteProductPreferencesStore', () => {
  it('loads null from an empty database', async () => {
    const store = new SqliteProductPreferencesStore(new NodeSqliteDatabase());
    expect(await store.load()).toBeNull();
  });

  it('round-trips, replaces in place, and survives reopening the file', async () => {
    const db = new NodeSqliteDatabase();
    const store = new SqliteProductPreferencesStore(db);
    await store.save(valid());
    expect(await store.load()).toEqual(valid());
    await store.save(valid({ onboardingComplete: true, gameCastMode: 'full' }));
    expect(await new SqliteProductPreferencesStore(db).load()).toEqual(
      valid({ onboardingComplete: true, gameCastMode: 'full' }),
    );
    const rows = await db.all<{ n: number }>(
      'SELECT COUNT(*) AS n FROM package_f_ui_preferences',
    );
    expect(rows[0]!.n).toBe(1);
  });

  it('refuses to write an invalid value and leaves the old one intact', async () => {
    const store = new SqliteProductPreferencesStore(new NodeSqliteDatabase());
    await store.save(valid());
    await expect(
      store.save({ ...valid(), guidanceMode: 'expert' } as never),
    ).rejects.toThrow(ProductPreferencesError);
    expect(await store.load()).toEqual(valid());
  });

  it('fails closed on a stored row that no longer matches the schema', async () => {
    const db = new NodeSqliteDatabase();
    const store = new SqliteProductPreferencesStore(db);
    await store.save(valid());
    await db.run('UPDATE package_f_ui_preferences SET payload = ?', [
      JSON.stringify({ ...valid(), schemaVersion: 7 }),
    ]);
    await expect(store.load()).rejects.toThrow(ProductPreferencesError);
    await db.run('UPDATE package_f_ui_preferences SET payload = ?', ['{nope']);
    await expect(store.load()).rejects.toThrow(ProductPreferencesError);
  });
});

describe('preference writes are not career writes', () => {
  it('leave the career snapshot, revision, fingerprint and history untouched', async () => {
    const db = new NodeSqliteDatabase();
    const careerStore = new SqliteCareerStore(db);
    const life = lifecycleOn(careerStore);
    await life.open();
    await life.createCareer();
    const before = {
      view: life.view(),
      snapshot: await careerStore.loadLatest(),
      history: await careerStore.loadHistorySince(0),
    };

    const prefs = new SqliteProductPreferencesStore(db);
    await prefs.save(valid());
    await prefs.save(valid({ guidanceMode: 'veteran', gameCastMode: 'full' }));
    await prefs.save(valid({ reduceMotionOverride: false }));

    expect(life.view()).toEqual(before.view);
    expect(await careerStore.loadLatest()).toEqual(before.snapshot);
    expect(await careerStore.loadHistorySince(0)).toEqual(before.history);
    // A brand-new lifecycle over the same file loads the same career.
    const reopened = lifecycleOn(new SqliteCareerStore(db));
    expect((await reopened.open()).status).toBe('loaded');
    expect(reopened.view().fingerprint).toBe(before.view.fingerprint);
  });

  it('cannot cause a kernel command or a save commit (guidance / GameCast changes)', async () => {
    const observed = new ObservedStore(new MemoryCareerStore());
    const life = lifecycleOn(observed);
    await life.open();
    await life.createCareer();
    const callsBefore = observed.saveCalls;
    const kernel = life.kernel!;
    const eventsBefore = kernel.eventCount;
    const revisionBefore = kernel.world.revision;
    const headBefore = kernel.chainHead;

    const service = new ProductPreferencesService(
      new MemoryProductPreferencesStore(),
    );
    await service.selectFranchise(NORTHFIELD, { status: 'empty', world: null });
    for (const mode of GUIDANCE_MODES)
      await service.update({ guidanceMode: mode });
    for (const mode of GAME_CAST_MODES)
      await service.update({ gameCastMode: mode });
    await service.update({
      onboardingComplete: true,
      reduceMotionOverride: true,
    });

    expect(observed.saveCalls).toBe(callsBefore);
    expect(kernel.eventCount).toBe(eventsBefore);
    expect(kernel.world.revision).toBe(revisionBefore);
    expect(kernel.chainHead).toBe(headBefore);
  });

  it('keeps product preferences structurally apart from the career lifecycle', () => {
    const source = readFileSync(
      join(__dirname, '..', 'src', 'preferences', 'productPreferences.ts'),
      'utf8',
    );
    expect(source).not.toMatch(
      /careerLifecycle|WorldKernel|\.submit\(|saveCommit/,
    );
  });
});

describe('ProductPreferencesService', () => {
  it('loads nothing before a franchise is chosen', async () => {
    const service = new ProductPreferencesService(
      new MemoryProductPreferencesStore(),
    );
    expect(await service.load()).toBeNull();
    expect(service.current).toBeNull();
  });

  it('selects a playable franchise, persists it, and defaults the rest', async () => {
    const store = new MemoryProductPreferencesStore();
    const service = new ProductPreferencesService(store);
    const chosen = await service.selectFranchise(SOUTHPORT, {
      status: 'empty',
      world: null,
    });
    expect(chosen).toEqual(defaultPreferencesFor(SOUTHPORT));
    expect(await store.load()).toEqual(chosen);
    expect(chosen.onboardingComplete).toBe(false);
  });

  it('rejects a franchise the product does not offer', async () => {
    const service = new ProductPreferencesService(
      new MemoryProductPreferencesStore(),
    );
    await expect(
      service.selectFranchise(
        {
          organizationId: entityId('org-northfield'),
          gmPersonId: entityId('person-sp-gm'),
          displayName: 'Mixed up',
          abbreviation: 'MIX',
          colors: { primary: '#FFFFFF' },
        },
        { status: 'empty', world: null },
      ),
    ).rejects.toThrow(ProductPreferencesError);
    expect(service.current).toBeNull();
  });

  it('lets the franchise change before a career exists, but never after', async () => {
    const service = new ProductPreferencesService(
      new MemoryProductPreferencesStore(),
    );
    await service.selectFranchise(NORTHFIELD, { status: 'empty', world: null });
    await service.update({ guidanceMode: 'light' });
    const changed = await service.selectFranchise(SOUTHPORT, {
      status: 'empty',
      world: null,
    });
    // The other settings the player already made survive a franchise change.
    expect(changed).toMatchObject({
      organizationId: SOUTHPORT.organizationId,
      guidanceMode: 'light',
    });

    const life = lifecycleOn(new MemoryCareerStore());
    await life.open();
    await life.createCareer();
    const world = life.kernel!.world;
    await expect(
      service.selectFranchise(NORTHFIELD, { status: 'ready', world }),
    ).rejects.toThrow(ProductPreferencesError);
    expect(service.current?.organizationId).toBe(SOUTHPORT.organizationId);
  });

  it('update never changes the franchise and needs a selection first', async () => {
    const service = new ProductPreferencesService(
      new MemoryProductPreferencesStore(),
    );
    await expect(service.update({ guidanceMode: 'light' })).rejects.toThrow(
      ProductPreferencesError,
    );
    await service.selectFranchise(NORTHFIELD, { status: 'empty', world: null });
    await expect(
      service.update({ organizationId: SOUTHPORT.organizationId } as never),
    ).rejects.toThrow(ProductPreferencesError);
    await expect(
      service.update({ guidanceMode: 'expert' } as never),
    ).rejects.toThrow(ProductPreferencesError);
    expect(service.current).toEqual(defaultPreferencesFor(NORTHFIELD));
  });
});

describe('evaluateSetup (franchise must match the loaded career)', () => {
  const loadedWorld = async () => {
    const life = lifecycleOn(new MemoryCareerStore());
    await life.open();
    await life.createCareer();
    return life.kernel!.world;
  };

  it('asks for a franchise when none is stored, and for a career once one is', () => {
    expect(
      evaluateSetup({ preferences: null, storedError: null, career: null }),
    ).toEqual({ phase: 'loading' });
    expect(
      evaluateSetup({
        preferences: null,
        storedError: null,
        career: { status: 'empty', world: null },
      }),
    ).toEqual({ phase: 'franchise_required' });
    expect(
      evaluateSetup({
        preferences: valid(),
        storedError: null,
        career: { status: 'empty', world: null },
      }),
    ).toEqual({ phase: 'career_required', preferences: valid() });
  });

  it('is ready only when the stored GM holds the stored organization in the loaded world', async () => {
    const world = await loadedWorld();
    for (const franchise of PACKAGE_F_PLAYABLE_FRANCHISES) {
      const preferences = defaultPreferencesFor(franchise);
      expect(
        evaluateSetup({
          preferences,
          storedError: null,
          career: { status: 'ready', world },
        }),
      ).toEqual({ phase: 'ready', preferences });
    }
  });

  it('enters setup repair, never another franchise, when the GM role does not match', async () => {
    const world = await loadedWorld();
    const firedGm = {
      ...world,
      people: {
        ...world.people,
        roleEpisodes: world.people.roleEpisodes.map((e) =>
          e.personId === NORTHFIELD.gmPersonId && e.role === 'general_manager'
            ? { ...e, endDate: '2020-01-01' }
            : e,
        ),
      },
    };
    const noGmRole = {
      ...world,
      people: {
        ...world.people,
        roleEpisodes: world.people.roleEpisodes.filter(
          (e) => e.personId !== NORTHFIELD.gmPersonId,
        ),
      },
    };
    [firedGm, noGmRole].forEach((broken) => {
      const state = evaluateSetup({
        preferences: defaultPreferencesFor(NORTHFIELD),
        storedError: null,
        career: { status: 'ready', world: broken },
      });
      expect(state.phase).toBe('repair');
      expect(JSON.stringify(state)).not.toContain(SOUTHPORT.organizationId);
    });
  });

  it('enters setup repair for unreadable preferences, a missing record, or an unusable career', async () => {
    const world = await loadedWorld();
    expect(
      evaluateSetup({
        preferences: null,
        storedError: 'bad row',
        career: { status: 'ready', world },
      }).phase,
    ).toBe('repair');
    // A career exists but no franchise was ever stored: do not guess one.
    expect(
      evaluateSetup({
        preferences: null,
        storedError: null,
        career: { status: 'ready', world },
      }).phase,
    ).toBe('repair');
    (['degraded', 'failed'] as const).forEach((status) =>
      expect(
        evaluateSetup({
          preferences: valid(),
          storedError: null,
          career: { status, world: null },
        }).phase,
      ).toBe('repair'),
    );
  });
});
