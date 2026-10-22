import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import v15 from '../data/2026-preseason/contract-acquisition-audit-v15.json';
import topology from '../data/2026-preseason/contract-source-blocker-topology-v15.json';

const sha256 = (bytes: Buffer): string =>
  createHash('sha256').update(bytes).digest('hex');

describe('contract source blocker topology V15 receipt', () => {
  it('partitions every V15 source blocker without reclassifying any player', () => {
    const v15Bytes = readFileSync(
      new URL(
        '../data/2026-preseason/contract-acquisition-audit-v15.json',
        import.meta.url,
      ),
    );
    expect(topology.input.auditSha256).toBe(sha256(v15Bytes));
    expect(topology.cutoff).toBe(v15.cutoff);
    expect(topology.summary.sourceBlocked).toBe(v15.summary.sourceBlocked);
    expect(topology.summary.partitioned).toBe(v15.summary.sourceBlocked);
    expect(topology.summary.pureCurrentSeasonEconomicsMissing).toBe(226);
    expect(topology.summary.purePostCutoffRewind).toBe(36);
    expect(topology.summary.historicalSourceMissing).toBe(69);
    expect(topology.summary.guaranteeEvidenceConflict).toBe(5);

    const expected = v15.results
      .filter((row) => row.status === 'source_blocked')
      .map((row) => ({
        referencePlayerId: row.referencePlayerId,
        reasonCodes: row.reasons.map((reason) => reason.code).sort(),
      }))
      .sort((a, b) => a.referencePlayerId.localeCompare(b.referencePlayerId));
    expect(topology.players).toEqual(expected);
  });
});
