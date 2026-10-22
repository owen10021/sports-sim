import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import v5 from '../data/2026-preseason/contract-acquisition-audit-v5.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v6.json';
import recovery from '../data/2026-preseason/termination-contract-recovery.json';

const sha = (relative: string): string =>
  crypto
    .createHash('sha256')
    .update(fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url))))
    .digest('hex');
const changedIds = ['gsis:00-0039416', 'gsis:00-0040054', 'gsis:00-0040450'];

describe('preseason contract acquisition audit v6', () => {
  it('uses exact pre-cutoff termination rewinds to advance only three players', () => {
    expect(receipt.version).toBe(6);
    expect(receipt.supersedes).toEqual({
      version: 5,
      receiptSha256: sha(
        '../data/2026-preseason/contract-acquisition-audit-v5.json',
      ),
      summary: v5.summary,
    });
    expect(receipt.sourceAdvance).toEqual({
      code: 'precutoff_termination_contract_recovery',
      recoveryReceiptSha256: sha(
        '../data/2026-preseason/termination-contract-recovery.json',
      ),
      recoveredCount: 3,
      unresolvedCount: 4,
      changedPlayerCount: 3,
    });
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 1442,
      sourceBlocked: 528,
      capabilityBlocked: 957,
    });
    expect(
      receipt.reasonCounts.post_cutoff_contract_state_requires_rewind,
    ).toBe(103);
    expect(receipt.reasonCounts.active_contract_club_mismatch).toBe(146);
    expect(receipt.reasonCounts.current_season_economics_missing).toBe(364);
  });

  it('changes exactly the recovered players and makes all three ready', () => {
    const before = new Map(
      v5.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = receipt.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed.map((row) => row.referencePlayerId)).toEqual(changedIds);
    expect(
      changed.every(
        (row) => row.status === 'ready' && row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(recovery.recovered.map((row) => row.referencePlayerId)).toEqual(
      changedIds,
    );
  });
});
