import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import recovery from '../data/2026-preseason/udfa-guarantee-allocation-recovery.json';
import v10 from '../data/2026-preseason/contract-acquisition-audit-v10.json';
import v11 from '../data/2026-preseason/contract-acquisition-audit-v11.json';

const sha = (path: string) =>
  createHash('sha256')
    .update(readFileSync(new URL(path, import.meta.url)))
    .digest('hex');

describe('contract acquisition audit V11 receipt', () => {
  it('advances only the two evidence-backed Tennessee UDFA allocations', () => {
    expect(v11.version).toBe(11);
    expect(v11.cutoff).toBe(v10.cutoff);
    expect(v11.supersedes).toEqual({
      version: 10,
      receiptSha256: sha(
        '../data/2026-preseason/contract-acquisition-audit-v10.json',
      ),
      summary: v10.summary,
    });
    expect(v11.sourceAdvance).toEqual({
      code: 'udfa_guarantee_allocation_recovery',
      recoveryReceiptSha256: sha(
        '../data/2026-preseason/udfa-guarantee-allocation-recovery.json',
      ),
      recoveredCount: recovery.results.length,
      changedPlayerCount: 2,
    });
    const before = new Map(
      v10.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = v11.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: 'gsis:00-0040919', status: 'ready', reasons: [] },
      { referencePlayerId: 'gsis:00-0040920', status: 'ready', reasons: [] },
    ]);
    expect(v11.summary).toEqual({
      total: 2927,
      ready: 1451,
      sourceBlocked: 519,
      capabilityBlocked: 957,
    });
    expect(v11.reasonCounts.guarantee_allocation_unresolved).toBe(34);
    expect(v11.productionSeedBlocked).toBe(true);
  });
});
