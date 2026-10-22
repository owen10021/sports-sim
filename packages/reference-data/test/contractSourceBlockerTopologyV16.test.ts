import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import v16 from '../data/2026-preseason/contract-acquisition-audit-v16.json';
import topology from '../data/2026-preseason/contract-source-blocker-topology-v16.json';

const sha256 = (bytes: Buffer): string =>
  createHash('sha256').update(bytes).digest('hex');

describe('contract source blocker topology V16 receipt', () => {
  it('partitions every V16 source blocker after the Titans recovery', () => {
    const v16Bytes = readFileSync(
      new URL(
        '../data/2026-preseason/contract-acquisition-audit-v16.json',
        import.meta.url,
      ),
    );
    expect(topology.input.auditSha256).toBe(sha256(v16Bytes));
    expect(topology.cutoff).toBe(v16.cutoff);
    expect(topology.summary.sourceBlocked).toBe(486);
    expect(topology.summary.partitioned).toBe(486);
    expect(topology.summary.pureCurrentSeasonEconomicsMissing).toBe(222);
    expect(topology.summary.purePostCutoffRewind).toBe(36);
    expect(topology.summary.historicalSourceMissing).toBe(69);
    expect(topology.summary.guaranteeEvidenceConflict).toBe(5);

    const expected = v16.results
      .filter((row) => row.status === 'source_blocked')
      .map((row) => ({
        referencePlayerId: row.referencePlayerId,
        reasonCodes: row.reasons.map((reason) => reason.code).sort(),
      }))
      .sort((a, b) => a.referencePlayerId.localeCompare(b.referencePlayerId));
    expect(topology.players).toEqual(expected);
  });
});
