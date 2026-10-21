import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import v3 from '../data/2026-preseason/contract-acquisition-audit-v3.json';
import receipt from '../data/2026-preseason/contract-acquisition-audit-v4.json';
import continuity from '../data/2026-preseason/pup-contract-continuity.json';

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;
const rawSha256 = (relative: string): string => {
  const path = fileURLToPath(new URL(relative, import.meta.url));
  return crypto
    .createHash('sha256')
    .update(fs.readFileSync(path))
    .digest('hex');
};

describe('preseason contract acquisition audit v4', () => {
  it('pins the evidence-backed Active/PUP continuity advance', () => {
    expect(receipt.version).toBe(4);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.supersedes).toEqual({
      version: 3,
      receiptSha256: rawSha256(
        '../data/2026-preseason/contract-acquisition-audit-v3.json',
      ),
      summary: v3.summary,
    });
    expect(receipt.sourceAdvance).toEqual({
      code: 'active_pup_activation_contract_continuity',
      continuityReceiptSha256: rawSha256(
        '../data/2026-preseason/pup-contract-continuity.json',
      ),
      acceptedPlayerCount: 5,
      changedPlayerCount: 5,
    });
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 1439,
      sourceBlocked: 531,
      capabilityBlocked: 957,
    });
    expect(receipt.productionSeedBlocked).toBe(true);
  });

  it('recomputes every aggregate from the 2,927 frozen results', () => {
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
      post_cutoff_contract_state_requires_rewind: 99,
      active_contract_club_mismatch: 149,
      historical_contract_source_missing: 69,
      per_game_roster_bonus_present: 525,
      legacy_proration_present: 326,
      void_year_economics_present: 184,
      other_bonus_present: 58,
      future_guarantee_present: 371,
      option_bonus_present: 128,
      workout_bonus_present: 472,
      guarantee_allocation_unresolved: 35,
    });
  });

  it('changes only the five frozen continuity players and exposes their next blocker honestly', () => {
    const continuityIds = new Set(
      continuity.results.map((row) => row.referencePlayerId),
    );
    const before = new Map(
      v3.results.map((row) => [row.referencePlayerId, row]),
    );
    const changed = receipt.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed.map((row) => row.referencePlayerId)).toEqual([
      'gsis:00-0030140',
      'gsis:00-0034373',
      'gsis:00-0035237',
      'gsis:00-0040731',
      'gsis:00-0040733',
    ]);
    for (const row of changed) {
      expect(continuityIds.has(row.referencePlayerId)).toBe(true);
      expect(row.reasons.map((reason) => reason.code)).not.toContain(
        'post_cutoff_contract_state_requires_rewind',
      );
    }
    expect(changed).toEqual([
      {
        referencePlayerId: 'gsis:00-0030140',
        status: 'capability_blocked',
        reasons: [{ code: 'workout_bonus_present' }],
      },
      {
        referencePlayerId: 'gsis:00-0034373',
        status: 'capability_blocked',
        reasons: [
          { code: 'legacy_proration_present' },
          { code: 'per_game_roster_bonus_present' },
          { code: 'void_year_economics_present' },
          { code: 'workout_bonus_present' },
        ],
      },
      {
        referencePlayerId: 'gsis:00-0035237',
        status: 'capability_blocked',
        reasons: [{ code: 'per_game_roster_bonus_present' }],
      },
      {
        referencePlayerId: 'gsis:00-0040731',
        status: 'capability_blocked',
        reasons: [{ code: 'future_guarantee_present' }],
      },
      {
        referencePlayerId: 'gsis:00-0040733',
        status: 'ready',
        reasons: [],
      },
    ]);
  });
});
