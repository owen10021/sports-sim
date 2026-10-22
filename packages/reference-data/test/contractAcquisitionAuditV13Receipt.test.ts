import { describe, expect, it } from 'vitest';
import v12 from '../data/2026-preseason/contract-acquisition-audit-v12.json';
import v13 from '../data/2026-preseason/contract-acquisition-audit-v13.json';
import recovery from '../data/2026-preseason/udfa-guarantee-allocation-recovery-v3.json';

describe('contract acquisition audit V13 receipt', () => {
  it('advances only cross-checked aggregate-table UDFA allocations', () => {
    expect(v13.version).toBe(13);
    expect(v13.cutoff).toBe(v12.cutoff);
    expect(recovery.results).toHaveLength(12);
    const ids = new Set(recovery.results.map((r) => r.referencePlayerId));
    for (const r of recovery.results)
      expect(r.signingBonus + r.guaranteedBaseSalary).toBe(
        r.aggregateGuarantee,
      );
    const before = new Map(v12.results.map((r) => [r.referencePlayerId, r]));
    const changed = v13.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(12);
    expect(
      changed.every(
        (r) =>
          ids.has(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v13.summary).toEqual({
      total: 2927,
      ready: 1471,
      sourceBlocked: 499,
      capabilityBlocked: 957,
    });
    expect(v13.reasonCounts.guarantee_allocation_unresolved).toBe(14);
    expect(v13.productionSeedBlocked).toBe(true);
  });
});
