import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import v8 from '../data/2026-preseason/contract-acquisition-audit-v8.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v9.json';

const sha = (relative: string): string =>
  crypto
    .createHash('sha256')
    .update(fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url))))
    .digest('hex');

describe('preseason contract acquisition audit v9', () => {
  it('advances only the exact Spotrac v8-gap UDFA recovery', () => {
    expect(receipt.version).toBe(9);
    expect(receipt.supersedes).toEqual({
      version: 8,
      receiptSha256: sha(
        '../data/2026-preseason/contract-acquisition-audit-v8.json',
      ),
      summary: v8.summary,
    });
    expect(receipt.sourceAdvance).toEqual({
      code: 'spotrac_udfa_v8_gap_recovery',
      recoveryReceiptSha256: sha(
        '../data/2026-preseason/spotrac-udfa-v8-gap-recovery.json',
      ),
      recoveredCount: 5,
      changedPlayerCount: 5,
    });
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 1448,
      sourceBlocked: 522,
      capabilityBlocked: 957,
    });
    expect(receipt.reasonCounts.current_season_economics_missing).toBe(358);
    expect(
      receipt.reasonCounts.post_cutoff_contract_state_requires_rewind,
    ).toBe(97);
    expect(receipt.reasonCounts.active_contract_club_mismatch).toBe(143);
    expect(receipt.reasonCounts.guarantee_allocation_unresolved).toBe(36);
  });

  it('changes exactly the five recovered players and preserves the unresolved guarantee blocker', () => {
    const before = new Map(
      v8.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = receipt.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      { referencePlayerId: 'gsis:00-0040945', status: 'ready', reasons: [] },
      { referencePlayerId: 'gsis:00-0041152', status: 'ready', reasons: [] },
      { referencePlayerId: 'gsis:00-0041166', status: 'ready', reasons: [] },
      {
        referencePlayerId: 'gsis:00-0041187',
        status: 'source_blocked',
        reasons: [{ code: 'guarantee_allocation_unresolved' }],
      },
      { referencePlayerId: 'gsis:00-0041246', status: 'ready', reasons: [] },
    ]);
  });
});
