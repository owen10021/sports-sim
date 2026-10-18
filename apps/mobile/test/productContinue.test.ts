import { describe, expect, it } from 'vitest';
import {
  nextMeaningfulBoundary,
  worldId,
  type PackageFProgressionBoundary,
} from '@sport-sim/sim-core';
import { CareerLifecycle } from '../src/lifecycle/careerLifecycle';
import { SqliteCareerStore } from '../src/persistence/sqliteCareerStore';
import { ProductPreferencesService } from '../src/preferences/productPreferences';
import { SqliteProductPreferencesStore } from '../src/preferences/sqliteProductPreferencesStore';
import {
  PACKAGE_F_CAREER_RULESET,
  PACKAGE_F_CAREER_SEED,
  PACKAGE_F_PLAYABLE_FRANCHISES,
} from '../src/product/productCareerConfig';
import { ProductCommandError } from '../src/product/productErrors';
import { ProductSession } from '../src/product/ProductSession';
import { NodeSqliteDatabase } from './support/nodeSqliteDatabase';

const NORTHFIELD = PACKAGE_F_PLAYABLE_FRANCHISES[0]!;

type BoundaryFn = typeof nextMeaningfulBoundary;

const sessionOn = (db: NodeSqliteDatabase, nextBoundary?: BoundaryFn) =>
  new ProductSession({
    lifecycle: new CareerLifecycle({
      store: new SqliteCareerStore(db),
      ruleset: PACKAGE_F_CAREER_RULESET,
      seed: PACKAGE_F_CAREER_SEED,
      idSource: { newWorldId: () => worldId('world-continue-test') },
    }),
    preferences: new ProductPreferencesService(
      new SqliteProductPreferencesStore(db),
    ),
    ruleset: PACKAGE_F_CAREER_RULESET,
    seed: PACKAGE_F_CAREER_SEED,
    nextBoundary,
  });

const readySession = async (nextBoundary?: BoundaryFn) => {
  const db = new NodeSqliteDatabase();
  const session = sessionOn(db, nextBoundary);
  await session.open();
  await session.selectFranchise(NORTHFIELD);
  await session.createCareer();
  return { db, session };
};

const commitCount = async (db: NodeSqliteDatabase) => {
  const store = new SqliteCareerStore(db);
  await store.initialize();
  return (await store.loadHistorySince(0)).commands.length;
};

const caught = async (work: () => Promise<unknown>): Promise<unknown> => {
  try {
    await work();
  } catch (error) {
    return error;
  }
  return undefined;
};

const waiting = (
  world: Parameters<BoundaryFn>[0],
): PackageFProgressionBoundary => ({
  kind: 'decision',
  targetDate: world.simDate,
  maxAdvanceDays: 0,
  blockingIds: ['game_plan_due:fixture-test'],
});

describe('ProductSession Continue boundary', () => {
  it('has no boundary and refuses to continue before setup is ready', async () => {
    const db = new NodeSqliteDatabase();
    const session = sessionOn(db);
    await session.open();
    expect(session.boundary()).toBeNull();
    const error = await caught(() => session.continueToBoundary());
    expect(error).toBeInstanceOf(ProductCommandError);
    expect((error as ProductCommandError).category).toBe('setup');
  });

  it('continues by exactly the legal distance as one ordinary AdvanceDays command', async () => {
    const { db, session } = await readySession();
    const boundary = session.boundary()!;
    expect(boundary.maxAdvanceDays).toBeGreaterThan(0);
    const before = session.getSnapshot().view!;
    const commitsBefore = await commitCount(db);

    const result = await session.continueToBoundary();

    const after = session.getSnapshot().view!;
    expect(result.saved).toBe(true);
    expect(after.simDate).toBe(boundary.targetDate);
    expect(after.revision).toBe(before.revision! + 1);
    // One command, through the same kernel path as any other advance.
    expect(await commitCount(db)).toBe(commitsBefore + 1);
  });

  it('is the same state as advancing by the same number of days directly', async () => {
    const a = await readySession();
    const b = await readySession();
    const days = a.session.boundary()!.maxAdvanceDays;
    await a.session.continueToBoundary();
    await b.session.advance(days);
    expect(a.session.getSnapshot().view!.fingerprint).toBe(
      b.session.getSnapshot().view!.fingerprint,
    );
  });

  it('refuses to move time while a decision is waiting and commits nothing', async () => {
    const { db, session } = await readySession((world) => waiting(world));
    expect(session.boundary()!.kind).toBe('decision');
    const dateBefore = session.getSnapshot().view!.simDate;
    const commitsBefore = await commitCount(db);

    const error = await caught(() => session.continueToBoundary());

    expect(error).toBeInstanceOf(ProductCommandError);
    expect((error as ProductCommandError).category).toBe('not_ready');
    expect((error as ProductCommandError).code).toBe('DECISION_WAITING');
    expect((error as ProductCommandError).message).toBe(
      'A decision needs you before time can move.',
    );
    expect(session.getSnapshot().view!.simDate).toBe(dateBefore);
    expect(await commitCount(db)).toBe(commitsBefore);
  });

  it('re-reads the boundary when the button is pressed, not when it was drawn', async () => {
    let decisionAppeared = false;
    const { db, session } = await readySession((world, viewer, ruleset) =>
      decisionAppeared
        ? waiting(world)
        : nextMeaningfulBoundary(world, viewer, ruleset),
    );
    // The screen drew a Continue button while time could move...
    expect(session.boundary()!.maxAdvanceDays).toBeGreaterThan(0);
    const dateBefore = session.getSnapshot().view!.simDate;
    const commitsBefore = await commitCount(db);
    // ...then a decision appeared before the press landed.
    decisionAppeared = true;

    const error = await caught(() => session.continueToBoundary());

    expect((error as ProductCommandError).code).toBe('DECISION_WAITING');
    expect(session.getSnapshot().view!.simDate).toBe(dateBefore);
    expect(await commitCount(db)).toBe(commitsBefore);
  });
});
