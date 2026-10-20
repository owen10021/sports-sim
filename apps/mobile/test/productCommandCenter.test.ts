import { describe, expect, it, vi } from 'vitest';
import {
  MemoryCareerStore,
  nextMeaningfulBoundary,
  worldId,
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
import { describeRecovery } from '../src/product/recoveryNotice';
import { NodeSqliteDatabase } from './support/nodeSqliteDatabase';

const NORTHFIELD = PACKAGE_F_PLAYABLE_FRANCHISES[0]!;
const SOUTHPORT = PACKAGE_F_PLAYABLE_FRANCHISES[1]!;

const lifecycleOn = (
  store: ConstructorParameters<typeof CareerLifecycle>[0]['store'],
) =>
  new CareerLifecycle({
    store,
    ruleset: PACKAGE_F_CAREER_RULESET,
    seed: PACKAGE_F_CAREER_SEED,
    idSource: { newWorldId: () => worldId('world-command-center-test') },
  });

const sessionOn = (
  db: NodeSqliteDatabase,
  lifecycle = lifecycleOn(new SqliteCareerStore(db)),
) =>
  new ProductSession({
    lifecycle,
    preferences: new ProductPreferencesService(
      new SqliteProductPreferencesStore(db),
    ),
    ruleset: PACKAGE_F_CAREER_RULESET,
    seed: PACKAGE_F_CAREER_SEED,
  });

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

describe('ProductSession.startCareer (first-launch setup)', () => {
  it('chooses the club, records the guidance mode and creates the career without any command', async () => {
    const db = new NodeSqliteDatabase();
    const session = sessionOn(db);
    await session.open();

    await session.startCareer(SOUTHPORT, 'light');

    const snapshot = session.getSnapshot();
    expect(snapshot.setup.phase).toBe('ready');
    expect(snapshot.preferences).toMatchObject({
      organizationId: SOUTHPORT.organizationId,
      guidanceMode: 'light',
      onboardingComplete: true,
    });
    expect(snapshot.view?.revision).toBe(0);
    expect(await commitCount(db)).toBe(0);
  });

  it('applies Advanced Setup presentation choices in the same step', async () => {
    const session = sessionOn(new NodeSqliteDatabase());
    await session.open();
    await session.startCareer(NORTHFIELD, 'light', {
      gameCastMode: 'full',
      reduceMotionOverride: true,
    });
    expect(session.getSnapshot().preferences).toMatchObject({
      guidanceMode: 'light',
      gameCastMode: 'full',
      reduceMotionOverride: true,
    });
  });

  it('leaves presentation defaults alone when none are chosen', async () => {
    const session = sessionOn(new NodeSqliteDatabase());
    await session.open();
    await session.startCareer(NORTHFIELD, 'guided');
    expect(session.getSnapshot().preferences).toMatchObject({
      gameCastMode: 'condensed',
      reduceMotionOverride: null,
    });
  });

  it('all guidance modes enter the career with onboarding complete', async () => {
    const session = sessionOn(new NodeSqliteDatabase());
    await session.open();
    await session.startCareer(NORTHFIELD, 'veteran');
    expect(session.getSnapshot().preferences).toMatchObject({
      guidanceMode: 'veteran',
      onboardingComplete: true,
    });
  });

  it('the franchise and guidance choices survive a restart', async () => {
    const db = new NodeSqliteDatabase();
    const first = sessionOn(db);
    await first.open();
    await first.startCareer(SOUTHPORT, 'guided');

    const second = sessionOn(db);
    await second.open();
    expect(second.getSnapshot().setup.phase).toBe('ready');
    expect(second.getSnapshot().preferences).toMatchObject({
      organizationId: SOUTHPORT.organizationId,
      guidanceMode: 'guided',
    });
  });

  it('refuses to run a second time and never replaces an existing career', async () => {
    const db = new NodeSqliteDatabase();
    const session = sessionOn(db);
    await session.open();
    await session.startCareer(NORTHFIELD, 'light');
    const fingerprint = session.getSnapshot().view!.fingerprint;

    const error = await caught(() => session.startCareer(SOUTHPORT, 'veteran'));

    expect(error).toBeInstanceOf(ProductCommandError);
    expect(session.getSnapshot().preferences?.organizationId).toBe(
      NORTHFIELD.organizationId,
    );
    expect(session.getSnapshot().preferences?.guidanceMode).toBe('light');
    expect(session.getSnapshot().view!.fingerprint).toBe(fingerprint);
  });
});

describe('ProductSession Command Center reads', () => {
  const readyOn = async (db = new NodeSqliteDatabase()) => {
    const session = sessionOn(db);
    await session.open();
    await session.startCareer(NORTHFIELD, 'guided');
    return { db, session };
  };

  it('has no Command Center, briefing or directory before setup is ready', async () => {
    const session = sessionOn(new NodeSqliteDatabase());
    await session.open();
    expect(session.commandCenter()).toBeNull();
    expect(session.returningBriefing()).toBeNull();
    expect(session.organizationDirectory()).toBeNull();
  });

  it('shows a calm Command Center for the chosen club when nothing needs the GM', async () => {
    const { session } = await readyOn();
    const center = session.commandCenter()!;
    expect(center.meta.organizationId).toBe(NORTHFIELD.organizationId);
    expect(center.meta.actorPersonId).toBe(NORTHFIELD.gmPersonId);
    expect(center.calm).toBe(true);
    expect(center.needsYou).toEqual([]);
  });

  it('names clubs from the public registry and marks the GM’s own', async () => {
    const { session } = await readyOn();
    const directory = session.organizationDirectory()!;
    const own = directory.organizations.filter((o) => o.own);
    expect(own.map((o) => o.organizationId)).toEqual([
      NORTHFIELD.organizationId,
    ]);
    expect(own[0]!.name).toMatch(/Northfield/);
  });

  it('the returning briefing agrees with Continue and changes nothing', async () => {
    const { db, session } = await readyOn();
    await session.advance(1);
    const before = session.getSnapshot().view!;
    const commits = await commitCount(db);

    const briefing = session.returningBriefing()!;

    expect(briefing.simDate).toBe(before.simDate);
    expect(briefing.decisionsWaiting).toEqual([]);
    expect(briefing.nextBoundary).toEqual(session.boundary());
    expect(session.getSnapshot().view!.fingerprint).toBe(before.fingerprint);
    expect(await commitCount(db)).toBe(commits);
  });

  it('resuming after any amount of real time passes no simulated time', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { db, session } = await readyOn();
      await session.advance(1);
      const before = session.getSnapshot().view!;

      vi.setSystemTime(new Date('2031-01-01T00:00:00Z'));
      const resumed = sessionOn(db);
      await resumed.open();

      const after = resumed.getSnapshot().view!;
      expect(after.simDate).toBe(before.simDate);
      expect(after.revision).toBe(before.revision);
      expect(after.fingerprint).toBe(before.fingerprint);
      expect(resumed.returningBriefing()!.simDate).toBe(before.simDate);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Continue and recovery', () => {
  it('recovering a save is explicit, and recovery itself makes no simulation progress', async () => {
    const career = new MemoryCareerStore();
    const db = new NodeSqliteDatabase();
    const first = sessionOn(db, lifecycleOn(career));
    await first.open();
    await first.startCareer(NORTHFIELD, 'guided');
    await first.advance(1);
    await first.advance(1);
    const expected = first.getSnapshot().view!;
    career.tamperWithSnapshotForTest(2, (s) => ({
      ...s,
      contentHash: 'f'.repeat(64),
    }));

    const second = sessionOn(db, lifecycleOn(career));
    await second.open();

    const view = second.getSnapshot().view!;
    expect(second.getSnapshot().setup.phase).toBe('ready');
    expect(view.recovery?.action).toBe('REPAIRED_LATEST_FROM_REPLAY');
    expect(view.revision).toBe(expected.revision);
    expect(view.fingerprint).toBe(expected.fingerprint);
    expect(view.simDate).toBe(expected.simDate);
    const notice = describeRecovery(view.recovery);
    expect(notice?.title).toBe('Save repaired');
    expect(second.returningBriefing()!.simDate).toBe(expected.simDate);
  });

  it('continuing from a calm day matches the boundary the Command Center promised', async () => {
    const db = new NodeSqliteDatabase();
    const session = sessionOn(db);
    await session.open();
    await session.startCareer(NORTHFIELD, 'guided');
    const promised = session.returningBriefing()!.nextBoundary;
    const direct = session.project((world, viewer) =>
      nextMeaningfulBoundary(world, viewer, PACKAGE_F_CAREER_RULESET),
    );
    expect(promised).toEqual(direct);
    await session.continue();
    expect(session.getSnapshot().view!.simDate).toBe(promised.targetDate);
  });
});
