import { describe, expect, it } from 'vitest';
import audit from '../data/2026-preseason/contract-acquisition-audit-v18.json';
import topology from '../data/2026-preseason/contract-source-blocker-topology-v18.json';

describe('contract source blocker topology V18', () => {
  it('pins every remaining source blocker after the Chargers recovery', () => {
    expect(topology.summary).toEqual({
      sourceBlocked: 459,
      partitioned: 459,
      pureCurrentSeasonEconomicsMissing: 195,
      purePostCutoffRewind: 36,
      historicalSourceMissing: 69,
      guaranteeEvidenceConflict: 5,
    });
    const sourceBlocked = audit.results.filter(
      (row) => row.status === 'source_blocked',
    );
    expect(topology.players).toHaveLength(sourceBlocked.length);
    expect(topology.players.map((row) => row.referencePlayerId)).toEqual(
      [...sourceBlocked]
        .sort((a, b) => a.referencePlayerId.localeCompare(b.referencePlayerId))
        .map((row) => row.referencePlayerId),
    );
    expect(
      topology.reasonSetCounts.reduce((sum, row) => sum + row.count, 0),
    ).toBe(459);
    expect(
      topology.reasonSetCounts.find(
        (row) => row.reasonSet === 'current_season_economics_missing',
      )?.count,
    ).toBe(195);
  });
});
