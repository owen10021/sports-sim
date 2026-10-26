import { describe, expect, it } from 'vitest';
import {
  NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS,
  SYNTHETIC_PACKAGE_C_RULESET,
  moneyAmount,
  requireTransactionRules,
  type TransactionRulesV1,
} from '@sport-sim/sim-core';
import {
  PRESEASON_REFERENCE_CUTOFF,
  auditPreseasonCapReadiness,
  type AuditableReferenceContractV1,
  type ReferenceSnapshotV1,
} from '../src/index';

const fact = <T>(value: T, sourceId = 'source-main') => ({
  value,
  effectiveAt: PRESEASON_REFERENCE_CUTOFF,
  sourceIds: [sourceId],
});

const productionRules = (): TransactionRulesV1 => {
  const base = requireTransactionRules(SYNTHETIC_PACKAGE_C_RULESET);
  return {
    ...base,
    seasonRules: base.seasonRules.map((season) =>
      season.season === 2026
        ? { ...season, salaryCap: moneyAmount(301_200_000) }
        : season,
    ),
    contracts: {
      ...base.contracts,
      capAccounting: {
        version: 'nfl_2026_signing_bonus_v1',
        postJune1DesignationLimit: 2,
        preseason: {
          offseasonTopContractCount: 51,
          regularSeasonStart: '2026-09-09',
          minimumBaseSalaryByCreditedSeasons:
            NFL_2026_MINIMUM_BASE_SALARY_BY_CREDITED_SEASONS,
        },
      },
    },
    waivers: {
      ...base.waivers,
      eligibility: {
        version: 'nfl_2026_credited_seasons_v1',
        veteranThresholdCreditedSeasons: 4,
        veteranWaiverWindow: {
          startDate: '2026-11-11',
          endDate: '2027-02-14',
        },
      },
    },
  };
};

const clubs = () =>
  Array.from({ length: 32 }, (_, index) => ({
    referenceClubId: `club-${index + 1}`,
    slot: index + 1,
    displayName: fact(`Club ${index + 1}`),
    capAdjustments: fact([], 'cap-source'),
  }));

const snapshot = (): ReferenceSnapshotV1 =>
  ({
    schemaVersion: 1,
    snapshotId: 'production-ready-test',
    effectiveAt: PRESEASON_REFERENCE_CUTOFF,
    timeZone: 'America/New_York',
    normalizedDataSchemaVersion: 'reference-snapshot-v1',
    importerVersion: 'test-importer-v1',
    sourceManifest: {
      version: 1,
      sources: [
        {
          sourceId: 'source-main',
          kind: 'official_league',
          locator: 'https://example.invalid/main',
          retrievedAt: '2026-10-20T12:00:00Z',
          effectiveAt: PRESEASON_REFERENCE_CUTOFF,
        },
        {
          sourceId: 'cap-source',
          kind: 'contract_reference',
          locator: 'https://example.invalid/cap',
          retrievedAt: '2026-10-20T12:00:00Z',
          effectiveAt: PRESEASON_REFERENCE_CUTOFF,
        },
      ],
    },
    clubs: clubs(),
    players: [
      {
        referencePlayerId: 'player-1',
        displayName: fact('Player One'),
        position: fact('QB'),
        dateOfBirth: fact('2000-01-01'),
        experienceSeasons: fact(3),
        creditedSeasons: fact(3),
        accruedSeasons: fact(3),
        leagueEntry: fact({ kind: 'drafted', draftSeason: 2023, round: 2 }),
        contractId: 'contract-1',
      },
    ],
    memberships: [
      {
        playerId: 'player-1',
        clubId: 'club-1',
        status: fact('active'),
      },
    ],
    contracts: [
      {
        referenceContractId: 'contract-1',
        playerId: 'player-1',
        clubId: 'club-1',
        startSeason: fact(2026),
        endSeason: fact(2026),
        baseSalaryBySeason: fact([{ season: 2026, amount: 1_200_000 }]),
        signingBonus: fact(0),
        guaranteedAmount: fact(0),
      },
    ],
  }) as ReferenceSnapshotV1;

const contract = (): AuditableReferenceContractV1 => ({
  ...snapshot().contracts[0]!,
  auditDetails: {
    rosterBonusBySeason: fact([{ season: 2026, amount: 0 }]),
    guaranteedBaseBySeason: fact([{ season: 2026, amount: 0 }]),
    aggregateGuaranteeScope: 'total_guaranteed_cash',
    structuralTerms: [],
    completeness: 'complete_public_economic_terms',
    salaryCapTreatment: fact('standard'),
  },
});

const codes = (
  report: ReturnType<typeof auditPreseasonCapReadiness>,
): readonly string[] => report.blockers.map((blocker) => blocker.code);

describe('2026 preseason production readiness', () => {
  it('accepts a fully sourced representable reference set and emits a deterministic checksum', () => {
    const a = auditPreseasonCapReadiness(
      snapshot(),
      [contract()],
      productionRules(),
    );
    const b = auditPreseasonCapReadiness(
      structuredClone(snapshot()),
      [structuredClone(contract())],
      productionRules(),
    );
    expect(a.productionSeedBlocked).toBe(false);
    expect(a.blockers).toEqual([]);
    expect(a.inputChecksum).toMatch(/^[0-9a-f]{64}$/);
    expect(b.inputChecksum).toBe(a.inputChecksum);
  });

  it.each([
    ['creditedSeasons', 'player_credited_seasons_missing'],
    ['accruedSeasons', 'player_accrued_seasons_missing'],
    ['leagueEntry', 'player_league_entry_missing'],
  ] as const)('blocks a rostered player missing %s', (field, code) => {
    const input = structuredClone(snapshot()) as any;
    delete input.players[0][field];
    const report = auditPreseasonCapReadiness(
      input,
      [contract()],
      productionRules(),
    );
    expect(report.productionSeedBlocked).toBe(true);
    expect(codes(report)).toContain(code);
  });

  it('requires a sourced cap-adjustment statement for every club, even when the list is empty', () => {
    const input = structuredClone(snapshot()) as any;
    delete input.clubs[7].capAdjustments;
    const report = auditPreseasonCapReadiness(
      input,
      [contract()],
      productionRules(),
    );
    expect(codes(report)).toContain('club_cap_adjustments_missing');
  });

  it('blocks cap adjustments whose public treatment cannot be mapped exactly', () => {
    const input = structuredClone(snapshot()) as any;
    input.clubs[0].capAdjustments = fact(
      [
        {
          adjustmentId: 'adjustment-1',
          season: 2026,
          direction: 'credit',
          amount: 1_000_000,
          kind: 'other',
          reason: 'unmodeled adjustment',
        },
      ],
      'cap-source',
    );
    const report = auditPreseasonCapReadiness(
      input,
      [contract()],
      productionRules(),
    );
    expect(codes(report)).toContain('cap_adjustment_unsupported');
  });

  it('blocks audited contract inputs that drift from the normalized snapshot contract', () => {
    const drifted = structuredClone(contract()) as any;
    drifted.baseSalaryBySeason = fact([{ season: 2026, amount: 1_200_001 }]);
    const report = auditPreseasonCapReadiness(
      snapshot(),
      [drifted],
      productionRules(),
    );
    expect(codes(report)).toContain('contract_audit_snapshot_mismatch');
  });

  it('requires a sourced salary-cap treatment and blocks veteran salary-benefit treatment', () => {
    const missing = structuredClone(contract()) as any;
    delete missing.auditDetails.salaryCapTreatment;
    expect(
      codes(
        auditPreseasonCapReadiness(snapshot(), [missing], productionRules()),
      ),
    ).toContain('contract_salary_cap_treatment_missing');

    const benefit = structuredClone(contract()) as any;
    benefit.auditDetails.salaryCapTreatment = fact('veteran_salary_benefit');
    expect(
      codes(
        auditPreseasonCapReadiness(snapshot(), [benefit], productionRules()),
      ),
    ).toContain('veteran_salary_benefit_unsupported');
  });

  it('accepts sourced future guarantees under the nominal Madden-style policy', () => {
    const future = structuredClone(contract()) as any;
    future.endSeason = fact(2027);
    future.baseSalaryBySeason = fact([
      { season: 2026, amount: 1_200_000 },
      { season: 2027, amount: 1_300_000 },
    ]);
    future.guaranteedAmount = fact(500_000);
    future.auditDetails.guaranteedBaseBySeason = fact([
      { season: 2026, amount: 0 },
      { season: 2027, amount: 500_000 },
    ]);
    const futureSnapshot = structuredClone(snapshot()) as any;
    futureSnapshot.contracts[0].endSeason = future.endSeason;
    futureSnapshot.contracts[0].baseSalaryBySeason = future.baseSalaryBySeason;
    futureSnapshot.contracts[0].guaranteedAmount = future.guaranteedAmount;
    const report = auditPreseasonCapReadiness(
      futureSnapshot,
      [future],
      productionRules(),
    );
    expect(codes(report)).not.toContain(
      'future_guarantee_acceleration_timing_unsupported',
    );
  });

  it('checksum covers sourced club cap inputs', () => {
    const before = auditPreseasonCapReadiness(
      snapshot(),
      [contract()],
      productionRules(),
    );
    const changed = structuredClone(snapshot()) as any;
    changed.clubs[0].capAdjustments = fact(
      [
        {
          adjustmentId: 'carryover-1',
          season: 2026,
          direction: 'credit',
          amount: 1,
          kind: 'carryover',
          reason: 'sourced carryover',
        },
      ],
      'cap-source',
    );
    const after = auditPreseasonCapReadiness(
      changed,
      [contract()],
      productionRules(),
    );
    expect(after.inputChecksum).not.toBe(before.inputChecksum);
  });
});
