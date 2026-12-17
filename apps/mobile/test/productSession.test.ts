import { describe, expect, it } from 'vitest';
import {
  MemoryCareerStore,
  fingerprintWorld,
  moneyAmount,
  PACKAGE_E_SCENARIO_RULESET,
  PACKAGE_E_SCENARIO_SEED,
  runPackageEThroughStore,
  worldId,
  type CareerSnapshot,
  type CareerStore,
  type CommitRecord,
  type RecoveryReport,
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
const SOUTHPORT = PACKAGE_F_PLAYABLE_FRANCHISES[1]!;

class FlakyStore implements CareerStore {
  failSaves = false;
  constructor(readonly inner: CareerStore) {}
  initialize = () => this.inner.initialize();
  async saveCommit(commit: CommitRecord): Promise<void> {
    if (this.failSaves) throw new Error('disk full');
    await this.inner.saveCommit(commit);
  }
  loadLatest = () => this.inner.loadLatest();
  listVerifiedSnapshots = () => this.inner.listVerifiedSnapshots();
  loadHistorySince = (revision: number) =>
    this.inner.loadHistorySince(revision);
  markRecovery = (report: RecoveryReport, snapshot?: CareerSnapshot) =>
    this.inner.markRecovery(report, snapshot);
  loadRecoveryLog = () => this.inner.loadRecoveryLog();
}
const buildLifecycle = (
  store: ConstructorParameters<typeof CareerLifecycle>[0]['store'],
) =>
  new CareerLifecycle({
    store,
    ruleset: PACKAGE_F_CAREER_RULESET,
    seed: PACKAGE_F_CAREER_SEED,
    idSource: { newWorldId: () => worldId('world-session-test') },
  });

const sessionOn = (
  db: NodeSqliteDatabase,
  lifecycle: CareerLifecycle = buildLifecycle(new SqliteCareerStore(db)),
) =>
  new ProductSession({
    lifecycle,
    preferences: new ProductPreferencesService(
      new SqliteProductPreferencesStore(db),
    ),
    ruleset: PACKAGE_F_CAREER_RULESET,
    seed: PACKAGE_F_CAREER_SEED,
  });

const readySession = async (franchise = NORTHFIELD) => {
  const db = new NodeSqliteDatabase();
  const session = sessionOn(db);
  await session.open();
  await session.selectFranchise(franchise);
  await session.createCareer();
  return { db, session };
};

const historyOf = async (db: NodeSqliteDatabase) => {
  const store = new SqliteCareerStore(db);
  await store.initialize();
  return store.loadHistorySince(0);
};

const caught = async (work: () => Promise<unknown>): Promise<unknown> => {
  try {
    await work();
  } catch (error) {
    return error;
  }
  return undefined;
};

describe('ProductSession setup flow', () => {
  it('opens empty, requires a franchise, then a career, then is ready', async () => {
    const db = new NodeSqliteDatabase();
    const session = sessionOn(db);
    await session.open();
    expect(session.getSnapshot().setup).toEqual({
      phase: 'franchise_required',
    });
    expect(session.getSnapshot().view?.status).toBe('empty');

    await session.selectFranchise(SOUTHPORT);
    expect(session.getSnapshot().setup.phase).toBe('career_required');

    await session.createCareer();
    const snapshot = session.getSnapshot();
    expect(snapshot.setup.phase).toBe('ready');
    expect(snapshot.view?.status).toBe('ready');
    expect(snapshot.view?.revision).toBe(0);
    expect(snapshot.preferences?.organizationId).toBe(SOUTHPORT.organizationId);
  });

  it('will not create a career before a franchise is chosen', async () => {
    const session = sessionOn(new NodeSqliteDatabase());
    await session.open();
    const error = await caught(() => session.createCareer());
    expect(error).toBeInstanceOf(ProductCommandError);
    expect((error as ProductCommandError).category).toBe('setup');
    expect(session.getSnapshot().view?.status).toBe('empty');
  });

  it('reopening the same database restores the same ready product', async () => {
    const { db, session } = await readySession(SOUTHPORT);
    await session.advance(1);
    const before = session.getSnapshot().view;
    const reopened = sessionOn(db);
    await reopened.open();
    expect(reopened.getSnapshot().setup.phase).toBe('ready');
    expect(reopened.getSnapshot().view?.fingerprint).toBe(before?.fingerprint);
    expect(reopened.getSnapshot().preferences?.organizationId).toBe(
      SOUTHPORT.organizationId,
    );
  });

  it('shows setup repair, and refuses commands, when the saved franchise is lost', async () => {
    const { db } = await readySession();
    await db.run('DELETE FROM package_f_ui_preferences');
    const reopened = sessionOn(db);
    await reopened.open();
    expect(reopened.getSnapshot().setup.phase).toBe('repair');
    const error = await caught(() => reopened.advance(1));
    expect(error).toBeInstanceOf(ProductCommandError);
    expect((error as ProductCommandError).category).toBe('setup');
    expect(reopened.getSnapshot().view?.revision).toBe(0);
  });

  it('shows setup repair when stored preferences are unreadable', async () => {
    const { db } = await readySession();
    await db.run('UPDATE package_f_ui_preferences SET payload = ?', ['{bad']);
    const reopened = sessionOn(db);
    await reopened.open();
    expect(reopened.getSnapshot().setup.phase).toBe('repair');
  });
});

describe('ProductSession.submit', () => {
  it('commits as the chosen seeded GM only, never as a caller-supplied actor', async () => {
    for (const franchise of PACKAGE_F_PLAYABLE_FRANCHISES) {
      const { db, session } = await readySession(franchise);
      const result = await session.submit({ type: 'AdvanceDays', days: 1 });
      expect(result).toEqual({ saved: true });
      const history = await historyOf(db);
      expect(history.commands).toHaveLength(1);
      expect(history.commands[0]!.envelope.actor).toEqual({
        kind: 'human_gm',
        id: franchise.gmPersonId,
      });
    }
  });

  it('has no way to name another actor: an actor-shaped first argument commits nothing', async () => {
    const { db, session } = await readySession(NORTHFIELD);
    const spoofed = session.submit as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>;
    const error = await caught(() =>
      spoofed.call(
        session,
        { kind: 'human_gm', id: SOUTHPORT.gmPersonId },
        { type: 'AdvanceDays', days: 1 },
      ),
    );
    expect(error).toBeInstanceOf(ProductCommandError);
    const history = await historyOf(db);
    expect(history.commands).toHaveLength(0);
    expect(session.getSnapshot().view?.revision).toBe(0);
  });
  it('translates a kernel rejection to a player-safe error that keeps diagnostics', async () => {
    const { session } = await readySession();
    const before = session.getSnapshot().view;
    const error = (await caught(() =>
      session.submit({ type: 'AdvanceDays', days: -1 }),
    )) as ProductCommandError;
    expect(error).toBeInstanceOf(ProductCommandError);
    expect(error.category).toBe('rejected');
    expect(error.code).toMatch(/^[A-Z_]+$/);
    expect(error.diagnostic.length).toBeGreaterThan(0);
    expect(error.message).not.toBe(error.diagnostic);
    expect(error.message).not.toMatch(
      /[A-Z]{2,}_[A-Z_]+|\bat\s+\S+\s*\(|stack/,
    );
    expect(session.getSnapshot().view?.revision).toBe(before?.revision);
  });

  it('wraps unexpected failures without leaking the raw message', async () => {
    const db = new NodeSqliteDatabase();
    class Exploding extends CareerLifecycle {
      override submit(): never {
        throw new Error('boom at Object.fn (C:\\secret\\path.ts:1:1)');
      }
    }
    const lifecycle = new Exploding({
      store: new SqliteCareerStore(db),
      ruleset: PACKAGE_F_CAREER_RULESET,
      seed: PACKAGE_F_CAREER_SEED,
      idSource: { newWorldId: () => worldId('world-session-test') },
    });
    const session = sessionOn(db, lifecycle);
    await session.open();
    await session.selectFranchise(NORTHFIELD);
    await session.createCareer();
    const error = (await caught(() =>
      session.submit({ type: 'AdvanceDays', days: 1 }),
    )) as ProductCommandError;
    expect(error).toBeInstanceOf(ProductCommandError);
    expect(error.category).toBe('unexpected');
    expect(error.message).not.toContain('boom');
    expect(error.message).not.toContain('secret');
    expect(error.diagnostic).toContain('boom');
  });

  it('reports committed-but-unsaved honestly instead of throwing or re-simulating', async () => {
    const flaky = new FlakyStore(new MemoryCareerStore());
    const db = new NodeSqliteDatabase();
    const session = sessionOn(db, buildLifecycle(flaky));
    await session.open();
    await session.selectFranchise(NORTHFIELD);
    await session.createCareer();
    flaky.failSaves = true;
    const result = await session.submit({ type: 'AdvanceDays', days: 1 });
    expect(result).toEqual({ saved: false });
    const view = session.getSnapshot().view!;
    expect(view.pendingCommits).toBe(1);
    expect(view.lastSaveError).toContain('disk full');
    expect(view.revision).toBe(1);
    flaky.failSaves = false;
    await session.flush();
    expect(session.getSnapshot().view?.pendingCommits).toBe(0);
    expect(session.getSnapshot().view?.revision).toBe(1);
  });
});

describe('ProductSession.project (the only world access)', () => {
  it('gives read builders the world and the chosen viewer, and changes nothing', async () => {
    const { session } = await readySession(SOUTHPORT);
    let fingerprintBefore = '';
    const seen = session.project((world, viewer) => {
      fingerprintBefore = fingerprintWorld(world);
      return { viewer, simDate: world.simDate };
    });
    expect(seen.viewer).toEqual({
      organizationId: SOUTHPORT.organizationId,
      actorPersonId: SOUTHPORT.gmPersonId,
    });
    expect(seen.simDate).toBe(session.getSnapshot().view?.simDate);
    session.project((world) =>
      expect(fingerprintWorld(world)).toBe(fingerprintBefore),
    );
  });

  it('exposes Team read models through the session without changing authoritative state', async () => {
    const { session } = await readySession(NORTHFIELD);
    const before = session.project((world) => fingerprintWorld(world));
    const roster = session.roster();
    expect(roster).not.toBeNull();
    expect(roster!.rows.length).toBeGreaterThan(1);

    const first = roster!.rows[0]!;
    const second = roster!.rows[1]!;
    const profile = session.playerProfile(first.playerId, 'roster');
    expect(profile?.snapshot.playerId).toBe(first.playerId);
    expect(profile?.snapshot.name).toBe(first.name);

    const team = session.teamProfiles('roster');
    expect(team).toHaveLength(roster!.rows.length);
    expect(team.map((row) => row.snapshot.playerId)).toEqual(
      roster!.rows.map((row) => row.playerId),
    );

    const comparison = session.comparePlayers(first.playerId, second.playerId);
    expect(comparison?.left.snapshot.playerId).toBe(first.playerId);
    expect(comparison?.right.snapshot.playerId).toBe(second.playerId);
    expect(Object.keys(comparison ?? {})).not.toContain('winner');
    expect(Object.keys(comparison ?? {})).not.toContain('score');
    expect(session.project((world) => fingerprintWorld(world))).toBe(before);
  });

  it('fails closed with a setup error until the product is ready', async () => {
    const session = sessionOn(new NodeSqliteDatabase());
    await session.open();
    expect(() => session.project((world) => world.simDate)).toThrow(
      ProductCommandError,
    );
    expect(session.roster()).toBeNull();
    expect(session.playerProfile('player-nf-01')).toBeNull();
    expect(session.comparePlayers('player-nf-01', 'player-nf-02')).toBeNull();
    expect(session.teamProfiles()).toEqual([]);
  });
});

describe('ProductSession store contract', () => {
  it('has a stable immutable snapshot that changes only on real change', async () => {
    const db = new NodeSqliteDatabase();
    const session = sessionOn(db);
    await session.open();
    const first = session.getSnapshot();
    expect(session.getSnapshot()).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);

    let notifications = 0;
    const unsubscribe = session.subscribe(() => {
      notifications += 1;
    });
    await session.selectFranchise(NORTHFIELD);
    expect(notifications).toBeGreaterThan(0);
    expect(session.getSnapshot()).not.toBe(first);
    const seen = notifications;
    unsubscribe();
    await session.updatePreferences({ guidanceMode: 'light' });
    expect(notifications).toBe(seen);
  });

  it('preference updates leave the career untouched', async () => {
    const { session } = await readySession();
    const before = session.getSnapshot().view;
    await session.updatePreferences({
      gameCastMode: 'full',
      onboardingComplete: true,
    });
    expect(session.getSnapshot().view).toEqual(before);
    expect(session.getSnapshot().preferences?.gameCastMode).toBe('full');
  });

  it('verifies the saved Package F career against the Package F ruleset and seed', async () => {
    const { session } = await readySession();
    await session.advance(1);
    const result = await session.verifySavedState();
    expect(result.save.ok).toBe(true);
    expect(result.replay.ok).toBe(true);
  });
});

describe('ProductSession front-office command paths', () => {
  it('submits a market inquiry as the chosen GM through the existing command path', async () => {
    const { db, session } = await readySession();
    const trade = session.tradeWorkspace(null)!;
    const asset = trade.candidateAssetRefs[0]!;
    const contactedOrganizationId =
      asset.kind === 'player_rights'
        ? trade.publicContext.players.find(
            (player) => player.playerId === asset.playerId,
          )!.holderOrganizationId!
        : trade.publicContext.picks.find(
            (pick) => pick.pickId === asset.pickId,
          )!.ownerOrganizationId;

    await session.marketInquiry(contactedOrganizationId, asset, 'seek');
    expect(
      session.tradeWorkspace(null)!.inquiryResponses.length,
    ).toBeGreaterThan(0);
    const history = await historyOf(db);
    expect(history.commands.at(-1)!.envelope.command.type).toBe(
      'SubmitMarketInquiry',
    );
    expect(history.commands.at(-1)!.envelope.actor.id).toBe(
      NORTHFIELD.gmPersonId,
    );
  });

  it('proposal-gates a roster status change and a later release instead of bypassing validation', async () => {
    const { db, session } = await readySession();
    await session.advance(1);
    const active = session
      .roster()!
      .rows.find((row) => row.rosterStatus === 'active')!;

    await session.changeRosterStatus(active.playerId, 'active_to_reserve');
    expect(
      session.roster()!.rows.find((row) => row.playerId === active.playerId)
        ?.rosterStatus,
    ).toBe('reserve');

    await session.advance(1);
    await session.releasePlayer(active.playerId);
    expect(
      session.roster()!.rows.some((row) => row.playerId === active.playerId),
    ).toBe(false);

    const history = await historyOf(db);
    const types = history.commands.map(
      (record) => record.envelope.command.type,
    );
    expect(types).toEqual(
      expect.arrayContaining([
        'SubmitProposal',
        'CommitRosterStatusProposal',
        'CommitReleaseProposal',
      ]),
    );
  });
});

describe('ProductSession front-office negotiation paths', () => {
  const advanceTo = async (session: ProductSession, date: string) => {
    while ((session.getSnapshot().view?.simDate ?? date) < date) {
      const current = session.getSnapshot().view!.simDate;
      const remaining = Math.ceil(
        (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${current}T00:00:00Z`)) /
          86_400_000,
      );
      await session.advance(Math.min(30, remaining));
    }
  };

  it('posts a real trade proposal and records the counterparty response', async () => {
    const { db, session } = await readySession();
    await session.advance(1);
    const view = session.tradeWorkspace(null)!;
    const own = view.ownAssetRefs[0]!;
    const theirs = view.candidateAssetRefs.find((asset) => {
      if (asset.kind === 'player_rights')
        return (
          view.publicContext.players.find((p) => p.playerId === asset.playerId)
            ?.holderOrganizationId !== view.meta.organizationId
        );
      return (
        view.publicContext.picks.find((p) => p.pickId === asset.pickId)
          ?.ownerOrganizationId !== view.meta.organizationId
      );
    })!;
    const counterpartyOrganizationId =
      theirs.kind === 'player_rights'
        ? view.publicContext.players.find(
            (p) => p.playerId === theirs.playerId,
          )!.holderOrganizationId!
        : view.publicContext.picks.find((p) => p.pickId === theirs.pickId)!
            .ownerOrganizationId;
    const draft = {
      organizationAId: view.meta.organizationId,
      organizationBId: counterpartyOrganizationId,
      assetsFromA: [own],
      assetsFromB: [theirs],
      validity: { expiresAt: null },
      contingencies: {},
    };

    await session.postTradeOffer(draft);
    const after = session.tradeWorkspace(null)!;
    expect(after.offers.length).toBeGreaterThan(0);
    expect(after.offerResponses.length).toBeGreaterThan(0);
    const history = await historyOf(db);
    expect(history.commands.map((c) => c.envelope.command.type)).toEqual(
      expect.arrayContaining([
        'SubmitProposal',
        'PostTradeOffer',
        'RequestTradeResponse',
      ]),
    );
  });

  it('submits, resolves, and can withdraw real contract offers without exposing player-private reasons', async () => {
    const { db, session } = await readySession();
    const tx = PACKAGE_F_CAREER_RULESET.rules.transactions!;
    const initialBoard = session.freeAgencyBoard()!;
    const season = tx.seasonRules.find(
      (candidate) => candidate.season === initialBoard.offerRules.currentSeason,
    )!;
    await advanceTo(session, season.freeAgencyOpen);
    const board = session.freeAgencyBoard()!;
    const player = board.candidates[0]!;
    const rules = board.offerRules;
    const terms = {
      startSeason: rules.currentSeason,
      signingBonus: moneyAmount(0),
      years: [
        {
          season: rules.currentSeason,
          baseSalary: moneyAmount(rules.minimumBaseSalary),
          rosterBonus: moneyAmount(0),
          guaranteedBase: moneyAmount(0),
        },
      ],
    };

    await session.submitContractOffer({
      playerId: player.playerId,
      terms,
      roleCommitment: 'depth',
      targetRosterStatus: 'active',
      priority: 100,
      contingencyGroupId: null,
    });
    const live = session
      .freeAgencyBoard()!
      .ownOffers.find((offer) => offer.playerId === player.playerId)!;
    expect(live.status).toBe('communicated');

    await session.resolveFreeAgencyMarket();
    expect(session.freeAgencyBoard()!.communications.length).toBeGreaterThan(0);

    const second = session
      .freeAgencyBoard()!
      .candidates.find((candidate) => candidate.playerId !== player.playerId);
    if (second !== undefined) {
      await session.submitContractOffer({
        playerId: second.playerId,
        terms,
        roleCommitment: 'depth',
        targetRosterStatus: 'active',
        priority: 50,
        contingencyGroupId: null,
      });
      const secondOffer = session
        .freeAgencyBoard()!
        .ownOffers.find(
          (offer) =>
            offer.playerId === second.playerId &&
            offer.status === 'communicated',
        )!;
      await session.withdrawContractOffer(
        secondOffer.offerId,
        secondOffer.revision,
      );
      expect(
        session
          .freeAgencyBoard()!
          .ownOffers.find((offer) => offer.offerId === secondOffer.offerId)!
          .status,
      ).toBe('withdrawn');
    }

    const history = await historyOf(db);
    const types = history.commands.map((c) => c.envelope.command.type);
    expect(types).toContain('SubmitContractOffer');
    expect(types).toContain('ResolveFreeAgencyMarket');
    expect(JSON.stringify(session.freeAgencyBoard())).not.toMatch(
      /reasons|preference/i,
    );
  }, 20_000);
});

describe('ProductSession game-day path', () => {
  const fixtureId = 'fixture-2027-w01-southport-at-northfield';

  it('reads Game Day purely and lets the kernel refuse an early resolution without creating a result', async () => {
    const { session } = await readySession(NORTHFIELD);
    const revision = session.getSnapshot().view?.revision;
    const gameDay = session.gameDay(fixtureId);
    expect(gameDay?.opponent.fixtureId).toBe(fixtureId);
    expect(session.getSnapshot().view?.revision).toBe(revision);
    expect(session.postgameForFixture(fixtureId)).toBeNull();

    const error = await caught(() => session.resolveDueGame(fixtureId));
    expect(error).toBeInstanceOf(ProductCommandError);
    expect(session.postgameForFixture(fixtureId)).toBeNull();
    expect(session.getSnapshot().view?.revision).toBe(revision);
  });

  it('reopens a resolved game from durable state and refuses to simulate it twice', async () => {
    const db = new NodeSqliteDatabase();
    const preferences = new ProductPreferencesService(
      new SqliteProductPreferencesStore(db),
    );
    await preferences.load();
    await preferences.selectFranchise(NORTHFIELD, {
      status: 'empty',
      world: null,
    });

    const stored = await runPackageEThroughStore(new SqliteCareerStore(db));
    expect(stored.loadStatus).toBe('loaded');
    expect(stored.reloadedGameIdentity?.fixtureId).toBe(fixtureId);

    const reopened = new ProductSession({
      lifecycle: new CareerLifecycle({
        store: new SqliteCareerStore(db),
        ruleset: PACKAGE_E_SCENARIO_RULESET,
        seed: PACKAGE_E_SCENARIO_SEED,
        idSource: { newWorldId: () => worldId('world-session-reopen-test') },
      }),
      preferences: new ProductPreferencesService(
        new SqliteProductPreferencesStore(db),
      ),
      ruleset: PACKAGE_E_SCENARIO_RULESET,
      seed: PACKAGE_E_SCENARIO_SEED,
    });
    await reopened.open();
    const final = reopened.postgameForFixture(fixtureId);
    expect(final?.fastSim.fixtureId).toBe(fixtureId);
    const resolvedRevision = reopened.getSnapshot().view?.revision;

    const duplicate = await caught(() => reopened.resolveDueGame(fixtureId));
    expect(duplicate).toBeInstanceOf(ProductCommandError);
    expect((duplicate as ProductCommandError).code).toBe(
      'GAME_ALREADY_RESOLVED',
    );
    expect(reopened.getSnapshot().view?.revision).toBe(resolvedRevision);
    expect(reopened.postgameForFixture(fixtureId)?.fastSim).toEqual(
      final?.fastSim,
    );
  }, 60_000);
});

describe('ProductSession live game boundary', () => {
  it('projects a due fixture through the safe Package G live-game view without mutating the career', async () => {
    const { session } = await readySession(NORTHFIELD);
    const before = session.getSnapshot().view!;
    const fixtureId = session.project((world) => {
      const fixture = world.football.fixtures.find(
        (row) =>
          row.homeOrganizationId === NORTHFIELD.organizationId ||
          row.awayOrganizationId === NORTHFIELD.organizationId,
      );
      if (fixture === undefined) throw new Error('expected seeded fixture');
      return fixture.id;
    });
    const live = session.liveGame(fixtureId);
    expect(['pregame', 'live', 'decision', 'final']).toContain(live.status);
    expect(live.fixtureId).toBe(fixtureId);
    expect(session.getSnapshot().view?.revision).toBe(before.revision);
    expect(session.getSnapshot().view?.fingerprint).toBe(before.fingerprint);
  });
});
describe('ProductSession live game controls', () => {
  it('refuses a premature live-game start without mutating the career', async () => {
    const { session } = await readySession(NORTHFIELD);
    const fixtureId = session.project(
      (world) =>
        world.football.fixtures.find(
          (row) =>
            row.homeOrganizationId === NORTHFIELD.organizationId ||
            row.awayOrganizationId === NORTHFIELD.organizationId,
        )!.id,
    );
    const before = session.getSnapshot().view!;
    const error = await caught(() => session.startLiveGame(fixtureId));
    expect(error).toBeInstanceOf(ProductCommandError);
    expect(session.getSnapshot().view?.revision).toBe(before.revision);
    expect(session.getSnapshot().view?.fingerprint).toBe(before.fingerprint);
    expect(session.liveGame(fixtureId).status).toBe('pregame');
  });
  it('refuses to advance before a live session exists without mutating the career', async () => {
    const { session } = await readySession(NORTHFIELD);
    const fixtureId = session.project((world) => world.football.fixtures.find((row) => row.homeOrganizationId === NORTHFIELD.organizationId || row.awayOrganizationId === NORTHFIELD.organizationId)!.id);
    const before = session.getSnapshot().view!;
    const error = await caught(() => session.advanceLiveGame(fixtureId));
    expect(error).toBeInstanceOf(ProductCommandError);
    expect(session.getSnapshot().view?.revision).toBe(before.revision);
    expect(session.getSnapshot().view?.fingerprint).toBe(before.fingerprint);
  });
});


describe('ProductSession live-game persistence guards', () => {
  it('preserves a rejected start across a durable reload', async () => {
    const { db, session } = await readySession(NORTHFIELD);
    const fixtureId = session.project((world) =>
      world.football.fixtures.find((row) =>
        row.homeOrganizationId === NORTHFIELD.organizationId ||
        row.awayOrganizationId === NORTHFIELD.organizationId,
      )!.id,
    );
    const before = session.getSnapshot().view!;
    expect(await caught(() => session.startLiveGame(fixtureId)))
      .toBeInstanceOf(ProductCommandError);
    const reopened = sessionOn(db);
    await reopened.open();
    expect(reopened.getSnapshot().view?.fingerprint).toBe(before.fingerprint);
    expect(reopened.getSnapshot().view?.revision).toBe(before.revision);
    expect(reopened.liveGame(fixtureId).status).toBe('pregame');
    expect((await historyOf(db)).commands).toHaveLength(0);
  });

  it('does not create a game when concurrent advance requests arrive before kickoff', async () => {
    const { db, session } = await readySession(NORTHFIELD);
    const fixtureId = session.project((world) =>
      world.football.fixtures.find((row) =>
        row.homeOrganizationId === NORTHFIELD.organizationId ||
        row.awayOrganizationId === NORTHFIELD.organizationId,
      )!.id,
    );
    const before = session.getSnapshot().view!;
    const errors = await Promise.all([
      caught(() => session.advanceLiveGame(fixtureId)),
      caught(() => session.advanceLiveGame(fixtureId)),
    ]);
    for (const error of errors) {
      expect(error).toBeInstanceOf(ProductCommandError);
      expect((error as ProductCommandError).code).toBe('LIVE_GAME_NOT_STARTED');
    }
    expect(session.getSnapshot().view?.fingerprint).toBe(before.fingerprint);
    expect(session.getSnapshot().view?.revision).toBe(before.revision);
    expect((await historyOf(db)).commands).toHaveLength(0);
  });
});
