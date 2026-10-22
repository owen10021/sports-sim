import { describe, expect, it } from 'vitest';
import v11 from '../data/2026-preseason/contract-acquisition-audit-v11.json';
import v12 from '../data/2026-preseason/contract-acquisition-audit-v12.json';
import recovery from '../data/2026-preseason/udfa-guarantee-allocation-recovery-v2.json';
import spotrac from '../data/2026-preseason/spotrac-udfa-recovery.json';

describe('contract acquisition audit V12 receipt', () => {
  it('advances only evidence-backed Packers and Falcons UDFA allocations', () => {
    expect(v12.version).toBe(12);
    expect(v12.cutoff).toBe(v11.cutoff);
    expect(recovery.results).toHaveLength(8);
    const ids = new Set(recovery.results.map((row) => row.referencePlayerId));
    const frozen = new Map(
      spotrac.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const row of recovery.results) {
      const prior = frozen.get(row.referencePlayerId);
      expect(prior?.frozenContractFingerprint.guarantees).toBe(
        row.aggregateGuarantee,
      );
      expect(prior?.spotracEvidence.signingBonus).toBe(row.signingBonus);
      expect(row.signingBonus + row.guaranteedBaseSalary).toBe(
        row.aggregateGuarantee,
      );
    }
    const before = new Map(
      v11.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = v12.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(8);
    expect(
      changed.every(
        (row) =>
          ids.has(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v12.summary).toEqual({
      total: 2927,
      ready: 1459,
      sourceBlocked: 511,
      capabilityBlocked: 957,
    });
    expect(v12.reasonCounts.guarantee_allocation_unresolved).toBe(26);
    expect(v12.productionSeedBlocked).toBe(true);
  });
});
