import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import july from '../data/2026-preseason/july-continuity-recovery.json';
import v9 from '../data/2026-preseason/contract-acquisition-audit-v9.json';
import v10 from '../data/2026-preseason/contract-acquisition-audit-v10.json';

const sha = (path: string) =>
  createHash('sha256')
    .update(readFileSync(new URL(path, import.meta.url)))
    .digest('hex');

describe('contract acquisition audit V10 receipt', () => {
  it('is a deterministic one-player advance from V9 using the frozen July receipt', () => {
    expect(v10.version).toBe(10);
    expect(v10.cutoff).toBe(v9.cutoff);
    expect(v10.supersedes).toEqual({
      version: 9,
      receiptSha256: sha(
        '../data/2026-preseason/contract-acquisition-audit-v9.json',
      ),
      summary: v9.summary,
    });
    expect(v10.sourceAdvance).toMatchObject({
      code: 'july_continuity_wayback_recovery',
      recoveryReceiptSha256: sha(
        '../data/2026-preseason/july-continuity-recovery.json',
      ),
      recoveredCount: july.summary.recovered,
      changedPlayerCount: 1,
    });

    const before = new Map(
      v9.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = v10.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed.map((row) => row.referencePlayerId)).toEqual([
      'gsis:00-0032156',
    ]);
    expect(changed[0]).toEqual({
      referencePlayerId: 'gsis:00-0032156',
      status: 'ready',
      reasons: [],
    });
    expect(v10.summary).toEqual({
      total: 2927,
      ready: 1449,
      sourceBlocked: 521,
      capabilityBlocked: 957,
    });
    expect(v10.reasonCounts.active_contract_club_mismatch).toBe(142);
    expect(v10.reasonCounts.current_season_economics_missing).toBe(357);
    expect(v10.productionSeedBlocked).toBe(true);
  });
});
