import { describe, expect, it } from 'vitest';
import {
  SYNTHETIC_PACKAGE_C_RULESET,
  buildAcquisitionDecisionView,
  requireTransactionRules,
  rosterLimitsForDate,
  type TransactionRulesV1,
} from '../src/index';
import {
  buildRosterCutdownDecisionInput,
  rosterComplianceAt,
} from '../src/rosterCalendar';
import {
  FLAT,
  commitSigning,
  latestOfferOf,
  openMarket,
  resolveMarket,
  sendOffer,
} from './support/freeAgencyHarness';
import {
  NF,
  newPackageCKernel,
  newVariantKernel,
  rulesOf,
} from './support/packageCHarness';
import { messageOf, okResult, runnerFor } from './support/orgHarness';

const preseasonRules = (): TransactionRulesV1 => {
  const base = requireTransactionRules(SYNTHETIC_PACKAGE_C_RULESET);
  return {
    ...base,
    seasonRules: base.seasonRules.map((season) =>
      season.season !== 2027
        ? season
        : {
            ...season,
            activeRosterLimit: 53,
            reserveRosterLimit: 20,
            practiceSquadLimit: 16,
            rosterLimitWindows: [
              {
                startDate: '2027-01-01',
                endDate: '2027-02-15',
                activeRosterLimit: 90,
                reserveRosterLimit: 20,
                practiceSquadLimit: 0,
              },
              {
                startDate: '2027-02-16',
                endDate: '2027-12-31',
                activeRosterLimit: 53,
                reserveRosterLimit: 20,
                practiceSquadLimit: 16,
              },
            ],
          },
    ),
  };
};

describe('preseason roster compliance', () => {
  it('is legal under the camp limit and reports deterministic excess when cutdown arrives', () => {
    const kernel = newPackageCKernel();
    const world = kernel.world;
    const tx = preseasonRules();
    const memberships = Array.from({ length: 54 }, (_, index) => ({
      id: `rec-test-${String(index).padStart(3, '0')}` as never,
      playerId: `player-test-${String(index).padStart(3, '0')}` as never,
      organizationId: NF.org as never,
      status: 'active' as const,
      effectiveFrom: '2027-01-01',
      effectiveUntil: null,
      sourceRecordId: `source-test-${String(index).padStart(3, '0')}` as never,
    }));
    const crowded = { ...world, roster: { ...world.roster, memberships } };

    expect(
      rosterComplianceAt(crowded, tx, NF.org as never, '2027-02-15').active,
    ).toEqual({
      count: 54,
      limit: 90,
      excess: 0,
      compliant: true,
    });
    expect(
      rosterComplianceAt(crowded, tx, NF.org as never, '2027-02-16').active,
    ).toEqual({
      count: 54,
      limit: 53,
      excess: 1,
      compliant: false,
    });
  });

  it('lets the existing release/waiver path cure a cutdown violation instead of inventing a second transaction system', () => {
    const kernel = newVariantKernel((tx) => ({
      ...tx,
      seasonRules: tx.seasonRules.map((season) =>
        season.season !== 2027
          ? season
          : {
              ...season,
              activeRosterLimit: 2,
              rosterLimitWindows: [
                {
                  startDate: '2027-01-01',
                  endDate: '2027-02-15',
                  activeRosterLimit: 10,
                  reserveRosterLimit: season.reserveRosterLimit,
                  practiceSquadLimit: season.practiceSquadLimit,
                },
                {
                  startDate: '2027-02-16',
                  endDate: '2027-12-31',
                  activeRosterLimit: 2,
                  reserveRosterLimit: season.reserveRosterLimit,
                  practiceSquadLimit: season.practiceSquadLimit,
                },
              ],
            },
      ),
    }));
    const r = runnerFor(kernel);
    okResult(r.run({ type: 'AdvanceDays', days: 1 }));
    expect(
      rosterComplianceAt(
        r.kernel.world,
        rulesOf(r.kernel),
        NF.org as never,
        '2027-02-16',
      ).active.excess,
    ).toBe(1);

    okResult(
      r.run({
        type: 'SubmitProposal',
        organizationId: NF.org,
        actingPersonId: NF.gm,
        category: 'roster',
        subjects: [{ kind: 'entity', id: 'player-nf-01' }],
        termsType: 'release_player_v1',
        terms: { playerId: 'player-nf-01' },
        requiredApproverPersonIds: [],
        expiresAt: null,
        contingencies: {},
      }),
    );
    const proposalId = r.kernel.world.decisions.proposals.at(-1)!.id;
    okResult(
      r.run({
        type: 'CommitReleaseProposal',
        actingPersonId: NF.gm,
        proposalId,
        expectedRevision: 1,
        beliefIds: [],
        evidenceClaimIds: [],
        rationale: { note: 'final cut' },
      }),
    );

    expect(
      rosterComplianceAt(
        r.kernel.world,
        rulesOf(r.kernel),
        NF.org as never,
        '2027-02-16',
      ).active.excess,
    ).toBe(0);
    expect(
      r.kernel.world.roster.waivers.some(
        (waiver) => waiver.playerId === 'player-nf-01',
      ),
    ).toBe(true);
  });

  it('represents practice-squad opening as calendar capacity rather than a UI flag', () => {
    const tx = preseasonRules();
    expect(rosterLimitsForDate(tx, '2027-02-15').practiceSquadLimit).toBe(0);
    expect(rosterLimitsForDate(tx, '2027-02-16').practiceSquadLimit).toBe(16);
  });

  it('blocks the existing practice-squad signing path before room opens and allows it after', () => {
    const kernel = newVariantKernel((tx) => ({
      ...tx,
      seasonRules: tx.seasonRules.map((season) =>
        season.season !== 2027
          ? season
          : {
              ...season,
              rosterLimitWindows: [
                {
                  startDate: '2027-01-01',
                  endDate: '2027-03-10',
                  activeRosterLimit: season.activeRosterLimit,
                  reserveRosterLimit: season.reserveRosterLimit,
                  practiceSquadLimit: 1,
                },
                {
                  startDate: '2027-03-11',
                  endDate: '2027-12-31',
                  activeRosterLimit: season.activeRosterLimit,
                  reserveRosterLimit: season.reserveRosterLimit,
                  practiceSquadLimit: 4,
                },
              ],
            },
      ),
    }));
    const r = runnerFor(kernel);
    openMarket(r);
    const early = sendOffer(r, NF.org, NF.gm, 'player-fa-01', {
      target: 'practice_squad',
      role: 'starter',
      terms: FLAT,
    });
    expect(messageOf(early.res)).toContain('roster capacity');

    okResult(r.run({ type: 'AdvanceDays', days: 1 }));
    okResult(
      sendOffer(r, NF.org, NF.gm, 'player-fa-01', {
        target: 'practice_squad',
        role: 'starter',
        terms: FLAT,
      }).res,
    );
    okResult(resolveMarket(r));
    const offer = latestOfferOf(r, NF.org, 'player-fa-01');
    expect(offer.status).toBe('accepted_pending_commit');
    okResult(commitSigning(r, NF.gm, offer));
    expect(
      r.kernel.world.roster.memberships.find(
        (membership) =>
          membership.playerId === 'player-fa-01' &&
          membership.effectiveUntil === null,
      )?.status,
    ).toBe('practice_squad');
  });

  it('builds cutdown input only from the organization-legitimate acquisition view', () => {
    const kernel = newPackageCKernel();
    const view = buildAcquisitionDecisionView(
      kernel.world,
      NF.org as never,
      NF.gm as never,
      rulesOf(kernel),
    );
    if (!view.ok) throw new Error(view.reason);
    const input = buildRosterCutdownDecisionInput(view.view);
    expect(input.organizationId).toBe(NF.org);
    expect(input.rosterAuthority).toEqual(view.view.authority.roster);
    expect(input.capBySeason).toEqual(view.view.own.capBySeason);
    expect(input.plans).toEqual(view.view.plans);
    expect(input.knowledge).toEqual(view.view.knowledge);
    expect(
      input.contracts.every((contract) => contract.organizationId === NF.org),
    ).toBe(true);
    expect(input.candidates.length).toBeGreaterThan(0);
    expect(JSON.stringify(input)).not.toMatch(/capabilities|valueBp/i);
    expect(input.candidates.map((candidate) => candidate.playerId)).toEqual(
      [...input.candidates.map((candidate) => candidate.playerId)].sort(),
    );
  });
});
