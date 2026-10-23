import { describe, expect, it } from 'vitest';
import audit from '../data/2026-preseason/contract-acquisition-audit-v25.json';
import topology from '../data/2026-preseason/contract-source-blocker-topology-v25.json';

describe('contract source blocker topology V25', () => {
  it('partitions every V25 source blocker without changing classifications', () => {
    expect(topology.input.audit).toBe('contract-acquisition-audit-v25.json');
    expect(topology.summary).toEqual({
      sourceBlocked: 402,
      partitioned: 402,
      pureCurrentSeasonEconomicsMissing: 138,
      purePostCutoffRewind: 36,
      historicalSourceMissing: 69,
      guaranteeEvidenceConflict: 5,
    });
    const blocked = audit.results
      .filter((row) => row.status === 'source_blocked')
      .map((row) => ({
        referencePlayerId: row.referencePlayerId,
        reasonCodes: row.reasons.map((reason) => reason.code).sort(),
      }))
      .sort((a, b) => a.referencePlayerId.localeCompare(b.referencePlayerId));
    expect(topology.players).toEqual(blocked);
    expect(topology.players).toHaveLength(audit.summary.sourceBlocked);
  });
});
