import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import baseline from '../data/2026-preseason/contract-acquisition-audit.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v2.json';
import supplemental from '../data/2026-preseason/supplemental-contract-recovery.json';
import spotrac from '../data/2026-preseason/spotrac-udfa-recovery.json';

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;
const rawSha256 = (relative: string): string => {
  const path = fileURLToPath(new URL(relative, import.meta.url));
  return crypto
    .createHash('sha256')
    .update(fs.readFileSync(path))
    .digest('hex');
};

describe('preseason contract acquisition audit v2', () => {
  it('pins the exact recovery receipts and measured universe split', () => {
    expect(receipt.version).toBe(2);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.supersedes).toEqual({
      version: 1,
      receiptSha256: rawSha256(
        '../data/2026-preseason/contract-acquisition-audit.json',
      ),
      summary: baseline.summary,
    });
    expect(receipt.recovery).toEqual({
      supplementalReceiptSha256: rawSha256(
        '../data/2026-preseason/supplemental-contract-recovery.json',
      ),
      spotracReceiptSha256: rawSha256(
        '../data/2026-preseason/spotrac-udfa-recovery.json',
      ),
      liveAccepted: 251,
      waybackAccepted: 22,
      spotracAccepted: 60,
      spotracGuaranteeAllocationResolved: 25,
      spotracGuaranteeAllocationUnresolved: 35,
      totalUniqueAccepted: 333,
    });
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 626,
      sourceBlocked: 536,
      capabilityBlocked: 1765,
    });
    expect(receipt.productionSeedBlocked).toBe(true);
  });

  it('recomputes every aggregate from the 2,927 frozen per-player results', () => {
    expect(receipt.results).toHaveLength(2927);
    const ids = receipt.results.map((row) => row.referencePlayerId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...ids].sort(compareText));

    const summary = {
      total: receipt.results.length,
      ready: receipt.results.filter((row) => row.status === 'ready').length,
      sourceBlocked: receipt.results.filter(
        (row) => row.status === 'source_blocked',
      ).length,
      capabilityBlocked: receipt.results.filter(
        (row) => row.status === 'capability_blocked',
      ).length,
    };
    expect(summary).toEqual(receipt.summary);

    const reasonCounts: Record<string, number> = {};
    for (const row of receipt.results) {
      if (row.status === 'ready') expect(row.reasons).toEqual([]);
      for (const reason of row.reasons) {
        reasonCounts[reason.code] = (reasonCounts[reason.code] ?? 0) + 1;
      }
    }
    expect(reasonCounts).toEqual(receipt.reasonCounts);
    expect(receipt.blockingReasonCodes).toEqual(
      Object.keys(reasonCounts).sort(compareText),
    );
    expect(receipt.reasonCounts).toEqual({
      current_season_economics_missing: 366,
      post_cutoff_contract_state_requires_rewind: 104,
      active_contract_club_mismatch: 149,
      historical_contract_source_missing: 69,
      legacy_proration_present: 1716,
      per_game_roster_bonus_present: 523,
      void_year_economics_present: 183,
      other_bonus_present: 58,
      future_guarantee_present: 370,
      option_bonus_present: 128,
      workout_bonus_present: 470,
      guarantee_allocation_unresolved: 35,
    });
  });

  it('changes only players covered by a committed recovery receipt', () => {
    const recoveredIds = new Set([
      ...supplemental.liveAccepted.map((row) => row.referencePlayerId),
      ...supplemental.waybackAccepted.map((row) => row.referencePlayerId),
      ...spotrac.results.map((row) => row.referencePlayerId),
    ]);
    expect(recoveredIds.size).toBe(333);

    const baselineById = new Map(
      baseline.results.map((row) => [row.referencePlayerId, row]),
    );
    const v2ById = new Map(
      receipt.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const [id, oldResult] of baselineById) {
      const nextResult = v2ById.get(id);
      expect(nextResult).toBeDefined();
      if (!recoveredIds.has(id)) expect(nextResult).toEqual(oldResult);
    }

    for (const id of recoveredIds) {
      const next = v2ById.get(id)!;
      expect(next.reasons.map((reason) => reason.code)).not.toContain(
        'current_season_economics_missing',
      );
    }
  });

  it('keeps the 35 unallocated Spotrac guarantees source-blocked and advances only resolved ones', () => {
    const byId = new Map(
      receipt.results.map((row) => [row.referencePlayerId, row]),
    );
    const unresolved = spotrac.results.filter(
      (row) => row.recovery.guaranteeAllocation === 'base_allocation_unknown',
    );
    const resolved = spotrac.results.filter(
      (row) => row.recovery.guaranteeAllocation === 'signing_only',
    );
    expect(unresolved).toHaveLength(35);
    expect(resolved).toHaveLength(25);

    for (const row of unresolved) {
      const result = byId.get(row.referencePlayerId)!;
      expect(result.status).toBe('source_blocked');
      expect(result.reasons.map((reason) => reason.code)).toContain(
        'guarantee_allocation_unresolved',
      );
    }
    for (const row of resolved) {
      const result = byId.get(row.referencePlayerId)!;
      expect(result.status).toBe('capability_blocked');
      expect(result.reasons.map((reason) => reason.code)).not.toContain(
        'guarantee_allocation_unresolved',
      );
    }
  });
});
