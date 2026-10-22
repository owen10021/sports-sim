import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import v6 from '../data/2026-preseason/contract-acquisition-audit-v6.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v7.json';

const sha = (relative: string): string =>
  crypto
    .createHash('sha256')
    .update(fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url))))
    .digest('hex');

describe('preseason contract acquisition audit v7', () => {
  it('advances only the exact first-season minimum-SFA recovery', () => {
    expect(receipt.version).toBe(7);
    expect(receipt.supersedes).toEqual({
      version: 6,
      receiptSha256: sha(
        '../data/2026-preseason/contract-acquisition-audit-v6.json',
      ),
      summary: v6.summary,
    });
    expect(receipt.sourceAdvance).toEqual({
      code: 'first_season_zero_cs_minimum_sfa_recovery',
      recoveryReceiptSha256: sha(
        '../data/2026-preseason/minimum-sfa-recovery.json',
      ),
      recoveredCount: 1,
      changedPlayerCount: 1,
    });
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 1443,
      sourceBlocked: 527,
      capabilityBlocked: 957,
    });
    expect(receipt.reasonCounts.current_season_economics_missing).toBe(363);
    expect(
      receipt.reasonCounts.post_cutoff_contract_state_requires_rewind,
    ).toBe(102);
    expect(receipt.reasonCounts.active_contract_club_mismatch).toBe(145);
  });

  it('changes exactly Walthall and promotes him to ready', () => {
    const before = new Map(
      v6.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = receipt.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toEqual([
      {
        referencePlayerId: 'gsis:00-0041311',
        status: 'ready',
        reasons: [],
      },
    ]);
  });
});
