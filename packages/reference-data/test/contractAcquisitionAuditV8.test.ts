import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import v7 from '../data/2026-preseason/contract-acquisition-audit-v7.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v8.json';

const sha = (relative: string): string =>
  crypto
    .createHash('sha256')
    .update(fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url))))
    .digest('hex');

describe('preseason contract acquisition audit v8', () => {
  it('advances only the exact absolute-floor SFA recovery', () => {
    expect(receipt.version).toBe(8);
    expect(receipt.supersedes).toEqual({
      version: 7,
      receiptSha256: sha(
        '../data/2026-preseason/contract-acquisition-audit-v7.json',
      ),
      summary: v7.summary,
    });
    expect(receipt.sourceAdvance).toEqual({
      code: 'absolute_floor_minimum_sfa_recovery',
      recoveryReceiptSha256: sha(
        '../data/2026-preseason/absolute-floor-sfa-recovery.json',
      ),
      recoveredCount: 1,
      changedPlayerCount: 1,
    });
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 1444,
      sourceBlocked: 526,
      capabilityBlocked: 957,
    });
    expect(receipt.reasonCounts.current_season_economics_missing).toBe(363);
    expect(
      receipt.reasonCounts.post_cutoff_contract_state_requires_rewind,
    ).toBe(101);
    expect(receipt.reasonCounts.active_contract_club_mismatch).toBe(144);
  });

  it('changes exactly Haggai and promotes him to ready', () => {
    const before = new Map(
      v7.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = receipt.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      {
        referencePlayerId: 'gsis:00-0037041',
        status: 'ready',
        reasons: [],
      },
    ]);
  });
});
