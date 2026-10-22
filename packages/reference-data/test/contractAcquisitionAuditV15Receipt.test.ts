import { describe, expect, it } from 'vitest';
import v14 from '../data/2026-preseason/contract-acquisition-audit-v14.json';
import v15 from '../data/2026-preseason/contract-acquisition-audit-v15.json';
import recovery from '../data/2026-preseason/udfa-guarantee-allocation-recovery-v5.json';
import spotrac from '../data/2026-preseason/spotrac-udfa-recovery.json';

describe('contract acquisition audit V15 receipt', () => {
  it('advances only exact remaining UDFA splits that agree with frozen evidence', () => {
    expect(v15.version).toBe(15);
    expect(v15.cutoff).toBe(v14.cutoff);
    expect(recovery.results).toHaveLength(3);
    expect(recovery.blockedEvidenceConflicts).toHaveLength(5);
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
      v14.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = v15.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(3);
    expect(
      changed.every(
        (row) =>
          ids.has(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v15.summary).toEqual({
      total: 2927,
      ready: 1480,
      sourceBlocked: 490,
      capabilityBlocked: 957,
    });
    expect(v15.reasonCounts.guarantee_allocation_unresolved).toBe(5);
    const conflicts = new Set(
      recovery.blockedEvidenceConflicts.map((row) => row.referencePlayerId),
    );
    const stillBlocked = v15.results.filter((row) =>
      conflicts.has(row.referencePlayerId),
    );
    expect(stillBlocked).toHaveLength(5);
    expect(
      stillBlocked.every(
        (row) =>
          row.status === 'source_blocked' &&
          row.reasons.some(
            (reason) => reason.code === 'guarantee_allocation_unresolved',
          ),
      ),
    ).toBe(true);
    expect(v15.productionSeedBlocked).toBe(true);
  });
});
