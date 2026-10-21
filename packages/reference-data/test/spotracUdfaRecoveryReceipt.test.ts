import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/spotrac-udfa-recovery.json';

const FLOOR = [885_000, 1_050_000, 1_165_000] as const;
const FLOOR_TOTAL = FLOOR.reduce((total, value) => total + value, 0);

describe('frozen Spotrac 2026 UDFA recovery receipt', () => {
  it('pins the source page, exact target cohort and measured recovery split', () => {
    expect(receipt).toMatchObject({
      version: 1,
      cutoff: '2026-08-05T23:59:59-04:00',
      method:
        'spotrac_2026_udfa_exact_aggregate_match_plus_cba_forced_floor_even_proration',
      source: {
        locator: 'https://www.spotrac.com/nfl/undrafted/_/year/2026',
        acquiredOn: '2026-10-21',
        htmlSha256:
          '679478dce2fecec28c5ac828beb121dcf00b08e7864b0d81667be465d10ae56e',
        parsedRows: 456,
      },
      targetCohort: {
        reason:
          'current_season_economics_missing_only_after_live_and_wayback_recovery',
        count: 286,
      },
      summary: {
        recovered: 60,
        guaranteeAllocationResolved: 25,
        guaranteeAllocationUnresolved: 35,
      },
    });
    expect(receipt.results).toHaveLength(60);
  });

  it('contains one deterministic recovery per player and never guesses a bonus remainder', () => {
    const ids = receipt.results.map((row) => row.referencePlayerId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...ids].sort());

    for (const row of receipt.results) {
      expect(row.spotracEvidence.years).toBe(3);
      expect(row.spotracEvidence.signingBonus).not.toBeNull();
      expect(row.spotracEvidence.practicalGuarantee).not.toBeNull();
      const signingBonus = row.spotracEvidence.signingBonus!;
      const practicalGuarantee = row.spotracEvidence.practicalGuarantee!;
      expect(signingBonus % 3).toBe(0);
      expect(row.spotracEvidence.totalValue).toBe(FLOOR_TOTAL + signingBonus);
      expect(row.frozenContractFingerprint.totalValue).toBe(
        row.spotracEvidence.totalValue,
      );
      expect(row.frozenContractFingerprint.guarantees).toBe(practicalGuarantee);
      expect(row.recovery.transform).toBe(
        '2026_udfa_cba_floor_plus_even_signing_proration',
      );
      expect(row.recovery.aggregateGuarantee).toBe(practicalGuarantee);
      expect(row.recovery.guaranteedBaseUnallocated).toBe(
        practicalGuarantee - signingBonus,
      );
      expect(
        row.recovery.seasonEconomics.map((season) => season.baseSalary),
      ).toEqual(FLOOR);
      expect(
        row.recovery.seasonEconomics.map((season) => season.proratedBonus),
      ).toEqual([signingBonus / 3, signingBonus / 3, signingBonus / 3]);
      expect(
        row.recovery.seasonEconomics.map((season) => season.cashPaid),
      ).toEqual([FLOOR[0] + signingBonus, FLOOR[1], FLOOR[2]]);
      expect(
        row.recovery.seasonEconomics.map((season) => season.capNumber),
      ).toEqual([
        FLOOR[0] + signingBonus / 3,
        FLOOR[1] + signingBonus / 3,
        FLOOR[2] + signingBonus / 3,
      ]);
    }
  });

  it('keeps unresolved salary-guarantee allocation explicit instead of assigning it to a year', () => {
    const resolved = receipt.results.filter(
      (row) => row.recovery.guaranteeAllocation === 'signing_only',
    );
    const unresolved = receipt.results.filter(
      (row) => row.recovery.guaranteeAllocation === 'base_allocation_unknown',
    );
    expect(resolved).toHaveLength(25);
    expect(unresolved).toHaveLength(35);
    for (const row of resolved) {
      expect(row.recovery.guaranteedBaseUnallocated).toBe(0);
      expect(
        row.recovery.seasonEconomics.map((season) => season.guaranteedSalary),
      ).toEqual([0, 0, 0]);
    }
    for (const row of unresolved) {
      expect(row.recovery.guaranteedBaseUnallocated).toBeGreaterThan(0);
      expect(
        row.recovery.seasonEconomics.map((season) => season.guaranteedSalary),
      ).toEqual([null, null, null]);
    }
  });
});
