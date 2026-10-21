import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import v4 from '../data/2026-preseason/contract-acquisition-audit-v4.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v5.json';
import continuity from '../data/2026-preseason/wire-contract-continuity.json';

const sha = (relative: string): string =>
  crypto
    .createHash('sha256')
    .update(fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url))))
    .digest('hex');
const changedIds = [
  'gsis:00-0036664',
  'gsis:00-0037041',
  'gsis:00-0039416',
  'gsis:00-0040054',
  'gsis:00-0040408',
  'gsis:00-0040450',
  'gsis:00-0041311',
];

describe('preseason contract acquisition audit v5', () => {
  it('adds wire-only post-cutoff evidence without changing the proven-ready population', () => {
    expect(receipt.version).toBe(5);
    expect(receipt.supersedes).toEqual({
      version: 4,
      receiptSha256: sha(
        '../data/2026-preseason/contract-acquisition-audit-v4.json',
      ),
      summary: v4.summary,
    });
    expect(receipt.sourceAdvance).toEqual({
      code: 'supplemental_postcutoff_transaction_evidence',
      continuityReceiptSha256: sha(
        '../data/2026-preseason/wire-contract-continuity.json',
      ),
      discoveredPlayerCount: 17,
      preservedContinuityCount: 10,
      rewindRequiredCount: 7,
      changedPlayerCount: 7,
    });
    expect(receipt.summary).toEqual(v4.summary);
    expect(
      receipt.reasonCounts.post_cutoff_contract_state_requires_rewind,
    ).toBe(106);
    expect(receipt.productionSeedBlocked).toBe(true);
  });

  it('changes only the seven termination/waiver cases and never blocks a proven-continuity player', () => {
    const before = new Map(
      v4.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = receipt.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed.map((row) => row.referencePlayerId)).toEqual(changedIds);
    const preserved = new Set(
      continuity.preserved.map((row) => row.referencePlayerId),
    );
    for (const row of changed) {
      expect(preserved.has(row.referencePlayerId)).toBe(false);
      expect(row.status).toBe('source_blocked');
      expect(row.reasons.map((reason) => reason.code)).toContain(
        'post_cutoff_contract_state_requires_rewind',
      );
    }
  });
});
