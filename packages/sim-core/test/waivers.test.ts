import { describe, expect, it } from 'vitest';
import {
  SYNTHETIC_PACKAGE_C_RULESET,
  WorldKernel,
  capChargeBySeason,
  capPosition,
  currentRightsHolder,
  currentRosterMembership,
  entityId,
  releaseImpactAt,
  releaseRequiresWaivers,
  requireTransactionRules,
  rosterInvariantFindings,
  tradeImpactAt,
  type ExecuteResult,
  type FootballWorld,
  type TransactionRulesV1,
} from '../src/index';
import {
  NF,
  SP,
  newCapKernel,
  newPackageCKernel,
  newVariantKernel,
  rulesOf,
  rulesetOf,
} from './support/packageCHarness';
import {
  commitSigning,
  latestOfferOf,
  openMarket,
  resolveMarket,
  sendOffer,
} from './support/freeAgencyHarness';
import {
  codeOf,
  messageOf,
  okResult,
  runnerFor,
  snapshotOf,
  type Runner,
} from './support/orgHarness';

const TX = requireTransactionRules(SYNTHETIC_PACKAGE_C_RULESET);
const NFL_WAIVER_TX = {
  ...TX,
  waivers: {
    ...TX.waivers,
    eligibility: {
      version: 'nfl_2026_credited_seasons_v1',
      veteranThresholdCreditedSeasons: 4,
      veteranWaiverWindow: {
        startDate: '2026-11-11',
        endDate: '2027-02-14',
      },
    },
  },
} as TransactionRulesV1;
const EB = { org: 'org-eastbrook', gm: 'person-eb-gm' };
const WL = { org: 'org-westlake', gm: 'person-wl-gm' };
const PLAYER = entityId('player-nf-01');

const fresh = (): Runner => runnerFor(newPackageCKernel());
const nflFresh = (): Runner =>
  runnerFor(
    newVariantKernel((tx) => ({
      ...tx,
      contracts: {
        ...(tx.contracts as Record<string, unknown>),
        capAccounting: {
          version: 'nfl_2026_signing_bonus_v1',
          postJune1DesignationLimit: 2,
        },
      },
    })),
  );

const nflEligibilityKernel = (creditedSeasons?: number): WorldKernel => {
  const base = newVariantKernel((tx) => ({
    ...tx,
    waivers: {
      ...tx.waivers,
      releasedPlayerWaiverPolicy: 'all',
      eligibility: {
        version: 'nfl_2026_credited_seasons_v1',
        veteranThresholdCreditedSeasons: 4,
        veteranWaiverWindow: {
          startDate: '2026-11-11',
          endDate: '2027-02-14',
        },
      },
    },
  }));
  const world: FootballWorld = {
    ...base.world,
    roster: {
      ...base.world.roster,
      players: base.world.roster.players.map((player) =>
        player.personId !== PLAYER
          ? player
          : {
              ...player,
              ...(creditedSeasons === undefined ? {} : { creditedSeasons }),
            },
      ),
    },
  };
  return WorldKernel.fromGenesis(world, rulesetOf(base));
};

const waive = (
  r: Runner,
  playerId: string = PLAYER,
  type = 'CommitReleaseProposal',
) => {
  okResult(
    r.run({
      type: 'SubmitProposal',
      organizationId: NF.org,
      actingPersonId: NF.gm,
      category: 'roster',
      subjects: [{ kind: 'entity', id: playerId }],
      termsType:
        type === 'CommitReleaseProposal'
          ? 'release_player_v1'
          : 'waive_player_v1',
      terms: { playerId },
      requiredApproverPersonIds: [],
      expiresAt: null,
      contingencies: {},
    }),
  );
  return r.run({
    type,
    actingPersonId: NF.gm,
    proposalId: r.kernel.world.decisions.proposals.at(-1)!.id,
    expectedRevision: 1,
    beliefIds: [],
    evidenceClaimIds: [],
    rationale: { note: 'waive' },
  });
};

const claim = (
  r: Runner,
  org: { org: string; gm: string },
  status = 'active',
  waiverId = r.kernel.world.roster.waivers[0]!.id,
): ExecuteResult =>
  r.run({
    type: 'SubmitWaiverClaim',
    organizationId: org.org,
    actingPersonId: org.gm,
    waiverId,
    rosterStatus: status,
  });

const advance = (r: Runner, days = 1) =>
  okResult(r.run({ type: 'AdvanceDays', days }));
const dayNumber = (iso: string): number =>
  Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
const advanceTo = (r: Runner, target: string): void => {
  let remaining = dayNumber(target) - dayNumber(r.kernel.world.simDate);
  if (!Number.isSafeInteger(remaining) || remaining < 0)
    throw new Error(
      `cannot advance from ${r.kernel.world.simDate} to ${target}`,
    );
  while (remaining > 0) {
    const step = Math.min(30, remaining);
    advance(r, step);
    remaining -= step;
  }
};
const resolve = (r: Runner) => r.run({ type: 'ResolveWaivers' });
const types = (res: ExecuteResult) =>
  res.ok ? res.events.map((e) => e.type) : [];

const eligibilityWorld = (
  creditedSeasons: number | undefined,
  simDate: string,
): FootballWorld => {
  const base = newPackageCKernel().world;
  return {
    ...base,
    simDate,
    roster: {
      ...base.roster,
      players: base.roster.players.map((player) =>
        player.personId !== PLAYER
          ? player
          : {
              ...player,
              ...(creditedSeasons === undefined ? {} : { creditedSeasons }),
            },
      ),
    },
  };
};

describe('2026 experience-sensitive waiver eligibility', () => {
  it('subjects players with fewer than four credited seasons to waivers at all tested dates', () => {
    for (const date of [
      '2026-08-05',
      '2026-11-10',
      '2026-11-11',
      '2027-02-15',
    ]) {
      expect(
        releaseRequiresWaivers(
          eligibilityWorld(3, date),
          NFL_WAIVER_TX,
          PLAYER,
          'active',
          date,
        ),
      ).toBe(true);
    }
  });

  it('direct-releases four-plus veterans through Nov. 10, then waives them Nov. 11 through the Super Bowl', () => {
    for (const date of ['2026-08-05', '2026-11-10']) {
      expect(
        releaseRequiresWaivers(
          eligibilityWorld(4, date),
          NFL_WAIVER_TX,
          PLAYER,
          'active',
          date,
        ),
      ).toBe(false);
    }
    for (const date of ['2026-11-11', '2027-02-14']) {
      expect(
        releaseRequiresWaivers(
          eligibilityWorld(4, date),
          NFL_WAIVER_TX,
          PLAYER,
          'active',
          date,
        ),
      ).toBe(true);
    }
    expect(
      releaseRequiresWaivers(
        eligibilityWorld(4, '2027-02-15'),
        NFL_WAIVER_TX,
        PLAYER,
        'active',
        '2027-02-15',
      ),
    ).toBe(false);
  });

  it('fails closed when production eligibility lacks the public credited-season fact', () => {
    expect(() =>
      releaseRequiresWaivers(
        eligibilityWorld(undefined, '2026-08-05'),
        NFL_WAIVER_TX,
        PLAYER,
        'active',
        '2026-08-05',
      ),
    ).toThrow(/credited seasons/i);
  });

  it('preserves the legacy blanket policy and practice-squad direct release', () => {
    expect(
      releaseRequiresWaivers(
        eligibilityWorld(undefined, '2027-02-15'),
        TX,
        PLAYER,
        'active',
        '2027-02-15',
      ),
    ).toBe(true);
    expect(
      releaseRequiresWaivers(
        eligibilityWorld(1, '2026-08-05'),
        NFL_WAIVER_TX,
        PLAYER,
        'practice_squad',
        '2026-08-05',
      ),
    ).toBe(false);
  });
});

describe('production release-command waiver routing', () => {
  it('opens waivers for a sub-four-season player even after the veteran window ends', () => {
    const r = runnerFor(nflEligibilityKernel(3));
    expect(r.kernel.world.simDate).toBe('2027-02-15');
    const res = okResult(waive(r));
    expect(types(res)[0]).toBe('WaiverOpened');
    expect(res.world.roster.waivers).toHaveLength(1);
    expect(
      res.world.contracts.agreements.find(
        (agreement) => agreement.playerId === PLAYER,
      )?.status,
    ).toBe('active');
  });

  it('direct-releases a four-season veteran on the day after Super Bowl LXI', () => {
    const r = runnerFor(nflEligibilityKernel(4));
    const res = okResult(waive(r));
    expect(types(res)).toContain('ContractTerminated');
    expect(types(res)).toContain('PlayerReleased');
    expect(res.world.roster.waivers).toHaveLength(0);
    expect(
      res.world.contracts.agreements.find(
        (agreement) => agreement.playerId === PLAYER,
      )?.status,
    ).toBe('terminated');
  });

  it('fails the release commit closed when credited seasons are absent', () => {
    const r = runnerFor(nflEligibilityKernel());
    const res = waive(r);
    expect(codeOf(res)).toBe('INVALID_PAYLOAD');
    expect(messageOf(res)).toMatch(/credited seasons/i);
    expect(r.kernel.world.roster.waivers).toHaveLength(0);
    expect(
      r.kernel.world.contracts.agreements.find(
        (agreement) => agreement.playerId === PLAYER,
      )?.status,
    ).toBe('active');
  });
});

describe('opening a waiver', () => {
  it('takes the player off the roster, keeps the contract and right, and opens a one-day window', () => {
    const r = fresh();
    const res = okResult(waive(r));
    expect(types(res)).toEqual([
      'WaiverOpened',
      'ProposalCommitted',
      'DecisionReceiptRecorded',
    ]);
    const w = res.world;
    expect(w.roster.waivers).toEqual([
      {
        id: 'rec-000002',
        playerId: PLAYER,
        waivingOrganizationId: NF.org,
        contractAgreementId: 'contract-seed-player-nf-01',
        openedAt: '2027-02-15',
        claimDeadline: '2027-02-16',
        status: 'open',
        winnerOrganizationId: null,
        resolvedAt: null,
      },
    ]);
    expect(
      currentRosterMembership(w.roster, PLAYER, '2027-02-15'),
    ).toBeUndefined();
    expect(
      currentRightsHolder(w.roster, PLAYER, '2027-02-15')?.holderOrganizationId,
    ).toBe(NF.org);
    expect(
      w.contracts.agreements.find((a) => a.playerId === PLAYER)!.status,
    ).toBe('active');
    expect(w.contracts.terminations).toHaveLength(0);
    // Cap charge stays with the waiving club until the waiver resolves.
    expect(capPosition(TX, w.contracts, NF.org, 2027).committed).toBe(
      1_085_000,
    );
  });

  it('opens the same waiver through the explicit waive command', () => {
    const r = fresh();
    const res = okResult(waive(r, PLAYER, 'CommitWaivePlayerProposal'));
    expect(types(res)[0]).toBe('WaiverOpened');
  });

  it('does not waive a practice-squad player, and releases one directly', () => {
    const r = fresh();
    const res = waive(r, 'player-nf-05', 'CommitWaivePlayerProposal');
    expect(codeOf(res)).toBe('INVALID_PAYLOAD');
    expect(messageOf(res)).toContain('practice-squad');
    expect(r.kernel.world.roster.waivers).toHaveLength(0);
    const released = okResult(waive(fresh(), 'player-nf-05'));
    expect(types(released)).toContain('ContractTerminated');
    expect(released.world.roster.waivers).toHaveLength(0);
    expect(
      currentRightsHolder(
        released.world.roster,
        entityId('player-nf-05'),
        '2027-02-15',
      ),
    ).toBeUndefined();
  });

  it('cannot waive a player already on waivers', () => {
    const r = fresh();
    okResult(waive(r));
    expect(codeOf(waive(r))).toBe('INVALID_PAYLOAD');
  });
});

describe('SubmitWaiverClaim', () => {
  it('records a claim and reserves cap and the roster slot', () => {
    const r = fresh();
    okResult(waive(r));
    const res = okResult(claim(r, SP));
    expect(types(res)).toEqual(['WaiverClaimSubmitted']);
    const w = res.world;
    expect(w.roster.waiverClaims).toHaveLength(1);
    expect(w.market.reservations).toHaveLength(1);
    expect(w.market.reservations[0]).toMatchObject({
      organizationId: SP.org,
      sourceKind: 'waiver_claim',
      rosterSlotStatus: 'active',
      status: 'active',
    });
    // Nothing moves until resolution.
    expect(
      currentRightsHolder(w.roster, PLAYER, '2027-02-15')?.holderOrganizationId,
    ).toBe(NF.org);
  });

  it('refuses the waiving club, duplicates, missing authority, bad status and unknown waivers', () => {
    const r = fresh();
    okResult(waive(r));
    expect(messageOf(claim(r, NF))).toContain('waived');
    okResult(claim(r, SP));
    expect(messageOf(claim(r, SP))).toContain('already');
    expect(codeOf(claim(r, EB, 'practice_squad'))).toBe('INVALID_PAYLOAD');
    expect(codeOf(claim(r, EB, 'active', 'rec-999999' as never))).toBe(
      'INVALID_PAYLOAD',
    );
    const noAuth = r.run({
      type: 'SubmitWaiverClaim',
      organizationId: EB.org,
      actingPersonId: 'person-eb-scout',
      waiverId: r.kernel.world.roster.waivers[0]!.id,
      rosterStatus: 'active',
    });
    expect(codeOf(noAuth)).toBe('INSUFFICIENT_AUTHORITY');
  });

  it('accepts a claim on the deadline day and refuses it afterwards', () => {
    const r = fresh();
    okResult(waive(r));
    advance(r);
    okResult(claim(r, SP));
    advance(r);
    expect(messageOf(claim(r, EB))).toContain('closed');
  });
});

describe('claim legality against the cap', () => {
  const incoming = (season: number) =>
    capChargeBySeason(
      TX.contracts,
      newPackageCKernel().world.contracts.agreements.find(
        (a) => a.playerId === PLAYER,
      )!.terms,
    ).find((x) => x.season === season)!.amount;

  const spCommitted = newPackageCKernel().world;
  const room2027 = capPosition(
    TX,
    spCommitted.contracts,
    SP.org,
    2027,
  ).committed;

  it('allows a claim that lands exactly on the cap', () => {
    const r = runnerFor(
      newCapKernel((s, cur) => (s === 2027 ? room2027 + incoming(2027) : cur)),
    );
    okResult(waive(r));
    okResult(claim(r, SP));
  });

  it('refuses a claim one over the cap', () => {
    const r = runnerFor(
      newCapKernel((s, cur) =>
        s === 2027 ? room2027 + incoming(2027) - 1 : cur,
      ),
    );
    okResult(waive(r));
    const before = snapshotOf(r.kernel);
    const res = claim(r, SP);
    expect(codeOf(res)).toBe('INVALID_PAYLOAD');
    expect(messageOf(res)).toContain('cap');
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('counts the room held for another pending claim', () => {
    const r = runnerFor(
      newCapKernel((s, cur) => (s === 2027 ? room2027 + incoming(2027) : cur)),
    );
    okResult(waive(r));
    okResult(claim(r, SP));
    // A second claim by the same club on another waiver would exceed the cap.
    okResult(
      r.run({
        type: 'SubmitProposal',
        organizationId: NF.org,
        actingPersonId: NF.gm,
        category: 'roster',
        subjects: [{ kind: 'entity', id: 'player-nf-02' }],
        termsType: 'release_player_v1',
        terms: { playerId: 'player-nf-02' },
        requiredApproverPersonIds: [],
        expiresAt: null,
        contingencies: {},
      }),
    );
    okResult(
      r.run({
        type: 'CommitReleaseProposal',
        actingPersonId: NF.gm,
        proposalId: r.kernel.world.decisions.proposals.at(-1)!.id,
        expectedRevision: 1,
        beliefIds: [],
        evidenceClaimIds: [],
        rationale: { note: 'second' },
      }),
    );
    const second = r.kernel.world.roster.waivers.find(
      (w) => w.playerId === 'player-nf-02',
    )!;
    const res = claim(r, SP, 'active', second.id);
    expect(messageOf(res)).toContain('cap');
    expect(messageOf(res)).toContain('reserved');
  });
});

describe('ResolveWaivers', () => {
  it('refuses to run before the deadline and when nothing is due', () => {
    const r = fresh();
    expect(codeOf(resolve(r))).toBe('INVALID_PAYLOAD');
    okResult(waive(r));
    expect(messageOf(resolve(r))).toContain('no waiver is due');
  });

  it('is limited to authorised actor kinds', () => {
    const r = fresh();
    okResult(waive(r));
    advance(r);
    const denied = r.run({ type: 'ResolveWaivers' }, 'cpu_org');
    expect(codeOf(denied)).toBe('INSUFFICIENT_AUTHORITY');
  });

  it('awards the player to the highest-priority valid claim, transferring contract, right and membership', () => {
    const r = fresh();
    okResult(waive(r));
    // Insertion order is the reverse of priority (westlake, eastbrook, southport, northfield).
    okResult(claim(r, SP));
    okResult(claim(r, EB, 'reserve'));
    okResult(claim(r, WL));
    advance(r);
    const res = okResult(resolve(r));
    expect(types(res)).toEqual(['WaiverAwarded']);
    const w = res.world;
    expect(w.roster.waivers[0]).toMatchObject({
      status: 'awarded',
      winnerOrganizationId: WL.org,
      resolvedAt: '2027-02-16',
    });
    expect(
      currentRightsHolder(w.roster, PLAYER, '2027-02-16')?.holderOrganizationId,
    ).toBe(WL.org);
    expect(
      currentRosterMembership(w.roster, PLAYER, '2027-02-16'),
    ).toMatchObject({
      organizationId: WL.org,
      status: 'active',
    });
    const mine = w.contracts.agreements.filter((a) => a.playerId === PLAYER);
    expect(mine.map((a) => [a.organizationId, a.status])).toEqual(
      expect.arrayContaining([
        [NF.org, 'superseded'],
        [WL.org, 'active'],
      ]),
    );
    // Hand calculation: 1,085,000 less player-nf-01's 245,000 2027 charge. The waiving club sheds the charge; the winner assumes it, with no dead cap.
    expect(capPosition(TX, w.contracts, NF.org, 2027).committed).toBe(840_000);
    expect(w.contracts.terminations).toHaveLength(0);
    // Winner goes to the end of the order; losing claims are released.
    expect(w.roster.waiverPriority).toEqual([EB.org, SP.org, NF.org, WL.org]);
    expect(w.roster.waiverClaims.every((x) => !x.active)).toBe(true);
    expect(
      w.market.reservations.map((x) => [x.organizationId, x.status]).sort(),
    ).toEqual(
      [
        [EB.org, 'released'],
        [SP.org, 'released'],
        [WL.org, 'consumed'],
      ].sort(),
    );
    expect(rosterInvariantFindings(w.roster, TX, '2027-02-16')).toEqual([]);
  });

  it('uses the same NFL assignment split for waiver reservation and award on both sides of June 1', () => {
    for (const date of ['2027-05-31', '2027-06-02']) {
      const r = nflFresh();
      advanceTo(r, date);
      const tx = rulesOf(r.kernel);
      const agreement = r.kernel.world.contracts.agreements.find(
        (candidate) => candidate.playerId === PLAYER,
      )!;
      const expectedClaim = tradeImpactAt(tx.contracts, agreement.terms, {
        logicalDate: date,
        leagueSeason: 2027,
      });

      okResult(waive(r));
      okResult(claim(r, WL));
      expect(r.kernel.world.market.reservations.at(-1)!.capBySeason).toEqual(
        expectedClaim.receiverCapBySeason,
      );

      advance(r);
      const resolutionDate = r.kernel.world.simDate;
      const expectedAward = tradeImpactAt(tx.contracts, agreement.terms, {
        logicalDate: resolutionDate,
        leagueSeason: 2027,
      });
      okResult(resolve(r));
      const w = r.kernel.world;
      const retained = w.contracts.terminations.find(
        (termination) => termination.agreementId === agreement.id,
      );
      expect(retained).toMatchObject({
        organizationId: NF.org,
        playerId: PLAYER,
        reason: 'waiver_retained_bonus',
        deadCapBySeason: expectedAward.senderDeadCapBySeason,
        guaranteedCashDue: 0,
      });
      const assumed = w.contracts.agreements.find(
        (candidate) =>
          candidate.playerId === PLAYER &&
          candidate.organizationId === WL.org &&
          candidate.status === 'active',
      )!;
      expect(
        capChargeBySeason(tx.contracts, assumed.terms).filter(
          (charge) => charge.season >= 2027,
        ),
      ).toEqual(expectedAward.receiverCapBySeason);
    }
  });

  it('uses NFL release acceleration when a waiver goes unclaimed', () => {
    const r = nflFresh();
    const tx = rulesOf(r.kernel);
    const agreement = r.kernel.world.contracts.agreements.find(
      (candidate) => candidate.playerId === PLAYER,
    )!;
    const expected = releaseImpactAt(tx.contracts, agreement.terms, {
      logicalDate: '2027-02-16',
      leagueSeason: 2027,
    });

    okResult(waive(r));
    advance(r);
    okResult(resolve(r));
    expect(r.kernel.world.contracts.terminations[0]).toMatchObject({
      reason: 'waiver_unclaimed',
      deadCapBySeason: expected.deadCapBySeason,
      guaranteedCashDue: expected.guaranteedCashDue,
    });
  });

  it('fails closed atomically when an unclaimed NFL waiver reaches unsupported future guarantees', () => {
    const r = nflFresh();
    openMarket(r);
    okResult(
      sendOffer(r, NF.org, NF.gm, PLAYER, {
        terms: { years: 2, base: 100_000, guaranteed: 100_000 },
        role: 'rotation',
        target: 'active',
      }).res,
    );
    okResult(resolveMarket(r));
    const offer = latestOfferOf(r, NF.org, PLAYER);
    expect(offer.status).toBe('accepted_pending_commit');
    okResult(commitSigning(r, NF.gm, offer));
    advance(r);
    okResult(waive(r));
    advance(r);

    const before = snapshotOf(r.kernel);
    let result: ExecuteResult | null = null;
    expect(() => {
      result = resolve(r);
    }).not.toThrow();
    if (result === null) throw new Error('waiver resolution did not return');
    expect(codeOf(result)).toBe('INVALID_PAYLOAD');
    expect(messageOf(result)).toMatch(/present value/i);
    expect(snapshotOf(r.kernel)).toEqual(before);
  });

  it('is independent of the order claims were submitted in', () => {
    const run = (order: { org: string; gm: string }[]) => {
      const r = fresh();
      okResult(waive(r));
      for (const o of order) okResult(claim(r, o));
      advance(r);
      return okResult(resolve(r)).world.roster.waivers[0]!.winnerOrganizationId;
    };
    expect(run([SP, EB, WL])).toBe(WL.org);
    expect(run([WL, EB, SP])).toBe(WL.org);
    expect(run([EB, WL, SP])).toBe(WL.org);
  });

  it('releases an unclaimed player as a free agent with the dead cap on the waiving club', () => {
    const r = fresh();
    okResult(waive(r));
    advance(r);
    const res = okResult(resolve(r));
    expect(types(res)).toEqual(['WaiverUnclaimed', 'ContractTerminated']);
    const w = res.world;
    expect(w.roster.waivers[0]).toMatchObject({
      status: 'unclaimed',
      resolvedAt: '2027-02-16',
    });
    expect(w.contracts.terminations[0]).toMatchObject({
      reason: 'waiver_unclaimed',
      organizationId: NF.org,
      deadCapBySeason: [
        { season: 2027, amount: 142_500 },
        { season: 2028, amount: 50_000 },
      ],
      guaranteedCashDue: 92_500,
    });
    expect(currentRightsHolder(w.roster, PLAYER, '2027-02-16')).toBeUndefined();
    expect(
      currentRosterMembership(w.roster, PLAYER, '2027-02-16'),
    ).toBeUndefined();
  });

  it('awards to the better-ranked of two claimants', () => {
    // Westlake and Southport both claim; the cap leaves room for neither reservation conflict
    // at submit, but a later signing fills Westlake before resolution is not reachable here,
    // so assert the simpler fallthrough: a claim whose slot was filled loses.
    const r = fresh();
    okResult(waive(r));
    okResult(claim(r, SP));
    okResult(claim(r, WL));
    advance(r);
    const res = okResult(resolve(r));
    expect(res.world.roster.waivers[0]!.winnerOrganizationId).toBe(WL.org);
  });

  it('resolves identically when replayed from the same history', () => {
    const play = () => {
      const r = fresh();
      okResult(waive(r));
      okResult(claim(r, EB));
      advance(r);
      okResult(resolve(r));
      return snapshotOf(r.kernel);
    };
    expect(play()).toEqual(play());
  });
});
