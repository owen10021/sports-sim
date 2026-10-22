import { describe, expect, it } from 'vitest';
import v13 from '../data/2026-preseason/contract-acquisition-audit-v13.json';
import v14 from '../data/2026-preseason/contract-acquisition-audit-v14.json';
import recovery from '../data/2026-preseason/udfa-guarantee-allocation-recovery-v4.json';
import spotrac from '../data/2026-preseason/spotrac-udfa-recovery.json';

describe('contract acquisition audit V14 receipt', () => {
  it('advances only independently cross-checked exact UDFA guarantee splits', () => {
    expect(v14.version).toBe(14);
    expect(v14.cutoff).toBe(v13.cutoff);
    expect(recovery.results).toHaveLength(6);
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
      v13.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = v14.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(6);
    expect(
      changed.every(
        (row) =>
          ids.has(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v14.summary).toEqual({
      total: 2927,
      ready: 1477,
      sourceBlocked: 493,
      capabilityBlocked: 957,
    });
    expect(v14.reasonCounts.guarantee_allocation_unresolved).toBe(8);
    expect(v14.productionSeedBlocked).toBe(true);
  });
});
