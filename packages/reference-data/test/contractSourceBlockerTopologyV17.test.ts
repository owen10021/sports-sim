import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import v17 from '../data/2026-preseason/contract-acquisition-audit-v17.json';
import topology from '../data/2026-preseason/contract-source-blocker-topology-v17.json';

const sha256 = (bytes: Buffer): string =>
  createHash('sha256').update(bytes).digest('hex');

describe('contract source blocker topology V17 receipt', () => {
  it('partitions every V17 source blocker after the Chiefs recovery', () => {
    const v17Bytes = readFileSync(
      new URL(
        '../data/2026-preseason/contract-acquisition-audit-v17.json',
        import.meta.url,
      ),
    );
    expect(topology.input.auditSha256).toBe(sha256(v17Bytes));
    expect(topology.cutoff).toBe(v17.cutoff);
    expect(topology.summary.sourceBlocked).toBe(472);
    expect(topology.summary.partitioned).toBe(472);
    expect(topology.summary.pureCurrentSeasonEconomicsMissing).toBe(208);
    expect(topology.summary.purePostCutoffRewind).toBe(36);
    expect(topology.summary.historicalSourceMissing).toBe(69);
    expect(topology.summary.guaranteeEvidenceConflict).toBe(5);

    const expected = v17.results
      .filter((row) => row.status === 'source_blocked')
      .map((row) => ({
        referencePlayerId: row.referencePlayerId,
        reasonCodes: row.reasons.map((reason) => reason.code).sort(),
      }))
      .sort((a, b) => a.referencePlayerId.localeCompare(b.referencePlayerId));
    expect(topology.players).toEqual(expected);
  });
});
