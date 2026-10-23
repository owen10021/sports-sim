import { describe, expect, it } from 'vitest';
import audit from '../data/2026-preseason/contract-acquisition-audit-v31.json';
import topology from '../data/2026-preseason/contract-source-blocker-topology-v31.json';
describe('contract source blocker topology V31', () => {
  it('partitions every V31 source blocker without changing classifications', () => {
    expect(topology.input.audit).toBe('contract-acquisition-audit-v31.json');
    expect(topology.summary).toEqual({
      sourceBlocked: 363,
      partitioned: 363,
      pureCurrentSeasonEconomicsMissing: 99,
      purePostCutoffRewind: 36,
      historicalSourceMissing: 69,
      guaranteeEvidenceConflict: 5,
    });
    const blocked = audit.results
      .filter((r) => r.status === 'source_blocked')
      .map((r) => ({
        referencePlayerId: r.referencePlayerId,
        reasonCodes: r.reasons.map((x) => x.code).sort(),
      }))
      .sort((a, b) => a.referencePlayerId.localeCompare(b.referencePlayerId));
    expect(topology.players).toEqual(blocked);
    expect(topology.players).toHaveLength(audit.summary.sourceBlocked);
  });
});
