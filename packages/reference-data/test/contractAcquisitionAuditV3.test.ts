import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import v2 from '../data/2026-preseason/contract-acquisition-audit-v2.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v3.json';

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;
const rawSha256 = (relative: string): string => {
  const path = fileURLToPath(new URL(relative, import.meta.url));
  return crypto
    .createHash('sha256')
    .update(fs.readFileSync(path))
    .digest('hex');
};

describe('preseason contract acquisition audit v3', () => {
  it('pins the prepaid-proration capability advance and measured universe split', () => {
    expect(receipt.version).toBe(3);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.supersedes).toEqual({
      version: 2,
      receiptSha256: rawSha256(
        '../data/2026-preseason/contract-acquisition-audit-v2.json',
      ),
      summary: v2.summary,
    });
    expect(receipt.capabilityAdvance).toEqual({
      code: 'historical_paid_bonus_proration_to_prepaid_schedule',
      changedPlayerCount: 1391,
      legacyProrationReasonRemovedCount: 1391,
    });
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 1438,
      sourceBlocked: 536,
      capabilityBlocked: 953,
    });
    expect(receipt.productionSeedBlocked).toBe(true);
  });

  it('recomputes every aggregate from the frozen per-player results', () => {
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
      per_game_roster_bonus_present: 523,
      legacy_proration_present: 325,
      void_year_economics_present: 183,
      other_bonus_present: 58,
      future_guarantee_present: 370,
      option_bonus_present: 128,
      workout_bonus_present: 470,
      guarantee_allocation_unresolved: 35,
    });
  });

  it('changes only legacy-proration classifications and removes no unrelated blocker', () => {
    const before = new Map(
      v2.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed: string[] = [];
    for (const next of receipt.results) {
      const prior = before.get(next.referencePlayerId);
      expect(prior).toBeDefined();
      if (JSON.stringify(prior) === JSON.stringify(next)) continue;
      changed.push(next.referencePlayerId);
      expect(prior!.status).toBe('capability_blocked');
      expect(prior!.reasons.map((reason) => reason.code)).toContain(
        'legacy_proration_present',
      );
      expect(next.reasons.map((reason) => reason.code)).not.toContain(
        'legacy_proration_present',
      );
      expect(next.reasons).toEqual(
        prior!.reasons.filter(
          (reason) => reason.code !== 'legacy_proration_present',
        ),
      );
      expect(['ready', 'capability_blocked']).toContain(next.status);
    }
    expect(changed).toHaveLength(1391);
  });
});
