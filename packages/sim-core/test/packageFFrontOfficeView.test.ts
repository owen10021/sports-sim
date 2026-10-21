import { describe, expect, it } from 'vitest';
import {
  SYNTHETIC_PACKAGE_D_RULESET,
  activeRightsFor,
  buildPackageFContractWorkspace,
  buildPackageFFreeAgencyBoard,
  buildPackageFTradeWorkspace,
  canonicalString,
  fingerprintWorld,
  entityId,
  moneyAmount,
  recordId,
  type ContractOfferRecord,
  type FootballWorld,
  type TradePackageV1,
} from '../src/index';
import { NF, SP } from './support/packageDHarness';
import {
  GM_VIEWER,
  OWN_PLAYER,
  medicalFixture,
} from './support/packageFPlayerHarness';

const RULESET = SYNTHETIC_PACKAGE_D_RULESET;
const OWN_PLAYER_ID = entityId(OWN_PLAYER);
const NFL_SIGNING_BONUS_RULESET = {
  ...RULESET,
  rules: {
    ...RULESET.rules,
    transactions:
      RULESET.rules.transactions === undefined
        ? undefined
        : {
            ...RULESET.rules.transactions,
            contracts: {
              ...RULESET.rules.transactions.contracts,
              capAccounting: {
                version: 'nfl_2026_signing_bonus_v1' as const,
                postJune1DesignationLimit: 2,
              },
            },
          },
  },
};

const withUnsupportedFutureGuarantee = (
  world: FootballWorld,
): FootballWorld => {
  const currentSeason = Number(world.simDate.slice(0, 4));
  return {
    ...world,
    contracts: {
      ...world.contracts,
      agreements: world.contracts.agreements.map((agreement) =>
        agreement.playerId === OWN_PLAYER_ID &&
        agreement.organizationId === GM_VIEWER.organizationId &&
        agreement.status === 'active'
          ? {
              ...agreement,
              terms: {
                startSeason: currentSeason,
                signingBonus: moneyAmount(100_000),
                years: [
                  {
                    season: currentSeason,
                    baseSalary: moneyAmount(100_000),
                    rosterBonus: moneyAmount(0),
                    guaranteedBase: moneyAmount(0),
                  },
                  {
                    season: currentSeason + 1,
                    baseSalary: moneyAmount(100_000),
                    rosterBonus: moneyAmount(0),
                    guaranteedBase: moneyAmount(100_000),
                  },
                ],
              },
            }
          : agreement,
      ),
    },
  };
};

const tradeDraft = (world: FootballWorld): TradePackageV1 => {
  const nf = activeRightsFor(world.roster, OWN_PLAYER_ID, world.simDate)[0]!;
  const spPlayer = world.roster.players.find((player) =>
    activeRightsFor(world.roster, player.personId, world.simDate).some(
      (right) => right.holderOrganizationId === SP.org,
    ),
  )!;
  const sp = activeRightsFor(
    world.roster,
    spPlayer.personId,
    world.simDate,
  ).find((right) => right.holderOrganizationId === SP.org)!;
  return {
    organizationAId: NF.org,
    organizationBId: SP.org,
    assetsFromA: [
      { kind: 'player_rights', playerId: OWN_PLAYER_ID, rightsId: nf.id },
    ],
    assetsFromB: [
      { kind: 'player_rights', playerId: spPlayer.personId, rightsId: sp.id },
    ],
    validity: { expiresAt: null },
    contingencies: {},
  };
};

const allKeys = (value: unknown, out = new Set<string>()): Set<string> => {
  if (Array.isArray(value)) {
    for (const item of value) allKeys(item, out);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      out.add(key);
      allKeys(item, out);
    }
  }
  return out;
};

const privateKeyLeaks = (value: unknown): readonly string[] =>
  [...allKeys(value)].filter((key) =>
    /playerPreferences|preferences|reasons|unmet|basisHash|maximumWillingness|acceptanceProbability|privateThreshold|offerScore|tradeValue/i.test(
      key,
    ),
  );

const withChangedPrivatePreferences = (
  world: FootballWorld,
): FootballWorld => ({
  ...world,
  market: {
    ...world.market,
    playerPreferences: world.market.playerPreferences.map((profile, index) => ({
      ...profile,
      security: index % 2 === 0 ? 'low' : 'high',
      earlyCash: index % 2 === 0 ? 'high' : 'low',
      roleOpportunity: index % 2 === 0 ? 'low' : 'high',
      contenderPreference: index % 2 === 0 ? 'high' : 'low',
      flexibility: index % 2 === 0 ? 'low' : 'high',
    })),
  },
});

const withRivalPrivateOffer = (world: FootballWorld): FootballWorld => {
  const player =
    world.roster.players.find(
      (candidate) =>
        activeRightsFor(world.roster, candidate.personId, world.simDate)
          .length === 0,
    ) ?? world.roster.players[0]!;
  const terms = world.contracts.agreements[0]!.terms;
  const offer: ContractOfferRecord = {
    id: recordId('record-rival-private-offer'),
    revision: 1,
    organizationId: SP.org,
    playerId: player.personId,
    agentPersonId: null,
    submittedBy: SP.gm,
    organizationProposalId: recordId('record-rival-private-proposal'),
    terms,
    roleCommitment: 'starter',
    targetRosterStatus: 'active',
    extension: false,
    contingencyGroupId: 'rival-secret-fallback',
    priority: 999,
    submittedAt: world.simDate,
    expiresAt: null,
    status: 'communicated',
    supersedesRevision: null,
    reservationId: null,
    communicated: [],
  };
  return {
    ...world,
    market: {
      ...world.market,
      contractOffers: [...world.market.contractOffers, offer],
    },
  };
};

const revokeFrontOfficeRights = (world: FootballWorld): FootballWorld => ({
  ...world,
  authority: {
    ...world.authority,
    grants: world.authority.grants.map((grant) =>
      grant.personId === NF.gm &&
      ['acquisition', 'major_trade', 'contract'].includes(grant.category)
        ? { ...grant, effectiveUntil: '2027-01-01' }
        : grant,
    ),
  },
});

describe('Package F front-office knowledge boundary', () => {
  it('does not expose player-private preference/evaluation fields anywhere', () => {
    const { world } = medicalFixture();
    const trade = buildPackageFTradeWorkspace(
      world,
      GM_VIEWER,
      RULESET,
      tradeDraft(world),
    );
    const contract = buildPackageFContractWorkspace(
      world,
      GM_VIEWER,
      OWN_PLAYER_ID,
      RULESET,
    );
    const freeAgency = buildPackageFFreeAgencyBoard(world, GM_VIEWER, RULESET);
    expect(privateKeyLeaks(trade)).toEqual([]);
    expect(privateKeyLeaks(contract)).toEqual([]);
    expect(privateKeyLeaks(freeAgency)).toEqual([]);
  });

  it('is byte-identical when only player-private preferences change', () => {
    const { world } = medicalFixture();
    const altered = withChangedPrivatePreferences(world);
    expect(
      canonicalString(
        buildPackageFContractWorkspace(
          world,
          GM_VIEWER,
          OWN_PLAYER_ID,
          RULESET,
        ),
      ),
    ).toBe(
      canonicalString(
        buildPackageFContractWorkspace(
          altered,
          GM_VIEWER,
          OWN_PLAYER_ID,
          RULESET,
        ),
      ),
    );
    expect(
      canonicalString(buildPackageFFreeAgencyBoard(world, GM_VIEWER, RULESET)),
    ).toBe(
      canonicalString(
        buildPackageFFreeAgencyBoard(altered, GM_VIEWER, RULESET),
      ),
    );
  });

  it('does not reveal a rival club private offer, priority or fallback group', () => {
    const { world } = medicalFixture();
    const altered = withRivalPrivateOffer(world);
    expect(
      canonicalString(buildPackageFFreeAgencyBoard(world, GM_VIEWER, RULESET)),
    ).toBe(
      canonicalString(
        buildPackageFFreeAgencyBoard(altered, GM_VIEWER, RULESET),
      ),
    );
  });

  it('does not change when only the rival organization private active plan changes', () => {
    const { world } = medicalFixture();
    const altered: FootballWorld = {
      ...world,
      plans: {
        ...world.plans,
        plans: world.plans.plans.map((plan) =>
          plan.organizationId === SP.org
            ? {
                ...plan,
                scopeKey: `${plan.scopeKey}-secret-rival-change`,
              }
            : plan,
        ),
      },
    };
    const draft = tradeDraft(world);
    expect(
      canonicalString(
        buildPackageFTradeWorkspace(world, GM_VIEWER, RULESET, draft),
      ),
    ).toBe(
      canonicalString(
        buildPackageFTradeWorkspace(altered, GM_VIEWER, RULESET, draft),
      ),
    );
  });
});

describe('Package F release consequence availability', () => {
  it('keeps the legacy view shape unchanged when release math is representable', () => {
    const { world } = medicalFixture();
    const view = buildPackageFContractWorkspace(
      world,
      GM_VIEWER,
      OWN_PLAYER_ID,
      RULESET,
    );
    expect(view).not.toHaveProperty('releaseConsequencesUnavailableReason');
  });

  it('fails closed instead of throwing when NFL future-guarantee release math is not representable', () => {
    const { world } = medicalFixture();
    const altered = withUnsupportedFutureGuarantee(world);
    const build = () =>
      buildPackageFContractWorkspace(
        altered,
        GM_VIEWER,
        OWN_PLAYER_ID,
        NFL_SIGNING_BONUS_RULESET,
      );
    expect(build).not.toThrow();
    const view = build();
    expect(view.releaseConsequences).toBeNull();
    expect(view.releaseConsequencesUnavailableReason).toMatch(/present value/i);
  });
});

describe('Package F front-office authority and local impact', () => {
  it('shows explicit action gates and disables them after the underlying rights are revoked', () => {
    const { world } = medicalFixture();
    const draft = tradeDraft(world);
    const baseTrade = buildPackageFTradeWorkspace(
      world,
      GM_VIEWER,
      RULESET,
      draft,
    );
    const baseContract = buildPackageFContractWorkspace(
      world,
      GM_VIEWER,
      OWN_PLAYER_ID,
      RULESET,
    );
    const baseFa = buildPackageFFreeAgencyBoard(world, GM_VIEWER, RULESET);
    expect(baseTrade.allowedActions.some((action) => action.enabled)).toBe(
      true,
    );
    expect(baseContract.allowedActions.every((action) => !action.enabled)).toBe(
      true,
    );
    expect(
      baseContract.allowedActions.every(
        (action) => action.disabledReason === 'market_closed',
      ),
    ).toBe(true);
    expect(baseFa.allowedActions.every((action) => !action.enabled)).toBe(true);
    expect(
      baseFa.allowedActions.every(
        (action) => action.disabledReason === 'market_closed',
      ),
    ).toBe(true);

    const revoked = revokeFrontOfficeRights(world);
    for (const view of [
      buildPackageFTradeWorkspace(revoked, GM_VIEWER, RULESET, draft),
      buildPackageFContractWorkspace(
        revoked,
        GM_VIEWER,
        OWN_PLAYER_ID,
        RULESET,
      ),
      buildPackageFFreeAgencyBoard(revoked, GM_VIEWER, RULESET),
    ]) {
      expect(view.allowedActions.every((action) => !action.enabled)).toBe(true);
      expect(
        view.allowedActions.every(
          (action) => action.disabledReason === 'missing_right',
        ),
      ).toBe(true);
    }
  });

  it('disables front-office actions when the authoritative market window or trade deadline is closed', () => {
    const { world } = medicalFixture();
    const closed: FootballWorld = { ...world, simDate: '2027-11-04' };
    const draft = tradeDraft(closed);
    const trade = buildPackageFTradeWorkspace(
      closed,
      GM_VIEWER,
      RULESET,
      draft,
    );
    const contract = buildPackageFContractWorkspace(
      closed,
      GM_VIEWER,
      OWN_PLAYER_ID,
      RULESET,
    );
    const freeAgency = buildPackageFFreeAgencyBoard(closed, GM_VIEWER, RULESET);
    expect(trade.allowedActions.every((action) => !action.enabled)).toBe(true);
    expect(
      trade.allowedActions.every(
        (action) => action.disabledReason === 'trade_deadline_passed',
      ),
    ).toBe(true);
    for (const view of [contract, freeAgency]) {
      expect(view.allowedActions.every((action) => !action.enabled)).toBe(true);
      expect(
        view.allowedActions.every(
          (action) => action.disabledReason === 'market_closed',
        ),
      ).toBe(true);
    }
  });

  it('previews the UI-authored trade locally without mutating world, RNG, events or decisions', () => {
    const { world } = medicalFixture();
    const beforeFingerprint = fingerprintWorld(world);
    const beforeJson = JSON.stringify(world);
    const beforeDraws = world.rng.draws;
    const beforeDecisionCount = world.decisions.proposals.length;
    const draft = tradeDraft(world);
    const view = buildPackageFTradeWorkspace(world, GM_VIEWER, RULESET, draft);

    expect(view.draft).not.toBeNull();
    expect(view.draft?.package).toEqual(draft);
    expect(view.draft?.ownImpact.organizationId).toBe(NF.org);
    expect(view.draft?.ownImpact.incomingAssets.length).toBeGreaterThan(0);
    expect(view.draft?.ownImpact.outgoingAssets.length).toBeGreaterThan(0);
    expect(fingerprintWorld(world)).toBe(beforeFingerprint);
    expect(world.rng.draws).toBe(beforeDraws);
    expect(world.decisions.proposals).toHaveLength(beforeDecisionCount);
    expect(JSON.stringify(world)).toBe(beforeJson);
  });

  it('provides stable public/own ids instead of a universal value or acceptance score', () => {
    const { world } = medicalFixture();
    const trade = buildPackageFTradeWorkspace(
      world,
      GM_VIEWER,
      RULESET,
      tradeDraft(world),
    );
    const contract = buildPackageFContractWorkspace(
      world,
      GM_VIEWER,
      OWN_PLAYER_ID,
      RULESET,
    );
    const fa = buildPackageFFreeAgencyBoard(world, GM_VIEWER, RULESET);
    expect(trade.candidatePlayerIds.length).toBeGreaterThan(0);
    expect(trade.ownAssetRefs.length).toBeGreaterThan(0);
    expect(trade.candidateAssetRefs.length).toBeGreaterThan(0);
    expect(
      trade.ownAssetRefs.every((asset) =>
        asset.kind === 'player_rights'
          ? asset.rightsId.length > 0
          : asset.pickId.length > 0,
      ),
    ).toBe(true);
    expect(contract.player.playerId).toBe(OWN_PLAYER_ID);
    expect(
      fa.candidates.every((candidate) => candidate.playerId.length > 0),
    ).toBe(true);
    expect(canonicalString({ trade, contract, fa })).not.toMatch(
      /trade[_ ]?value|acceptance[_ ]?probability|willingness[_ ]?score|overall[_ ]?score/i,
    );
  });
});

describe('Package F public offer drafting rules', () => {
  it('exposes only public contract-rule inputs needed to author an offer', () => {
    const { world } = medicalFixture();
    const contract = buildPackageFContractWorkspace(
      world,
      GM_VIEWER,
      OWN_PLAYER_ID,
      RULESET,
    );
    const freeAgency = buildPackageFFreeAgencyBoard(world, GM_VIEWER, RULESET);
    const rules = RULESET.rules.transactions!.contracts;

    expect(contract.offerRules.minimumBaseSalary).toBe(rules.minimumBaseSalary);
    expect(contract.offerRules.minYears).toBe(rules.minYears);
    expect(contract.offerRules.maxYears).toBe(rules.maxYears);
    expect(freeAgency.offerRules).toEqual(contract.offerRules);
    expect(canonicalString(contract.offerRules)).not.toMatch(
      /accept|willing|preference|rating|potential/i,
    );
  });
});
