import { describe, expect, it } from 'vitest';
import v44 from '../data/2026-preseason/contract-acquisition-audit-v44.json';
import v45 from '../data/2026-preseason/contract-acquisition-audit-v45.json';

const normalizedCodes = new Set([
  'legacy_proration_present',
  'option_bonus_present',
  'other_bonus_present',
  'void_year_economics_present',
]);

describe('contract acquisition audit V45 Madden-style normalization policy', () => {
  it('normalizes real-world accounting mechanics instead of blocking the playable universe', () => {
    expect(v45.version).toBe(45);
    expect(v45.cutoff).toBe(v44.cutoff);
    expect(v45.summary).toEqual({
      total: 2927,
      ready: 2591,
      sourceBlocked: 336,
      capabilityBlocked: 0,
    });
    expect(v45.productionSeedBlocked).toBe(true);
    for (const code of normalizedCodes)
      expect(code in v45.reasonCounts).toBe(false);

    const before = new Map(
      v44.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const row of v45.results) {
      const prior = before.get(row.referencePlayerId);
      expect(prior).toBeDefined();
      if (prior?.status === 'capability_blocked') {
        expect(row.status).toBe('ready');
        expect(row.reasons).toEqual([]);
      } else {
        expect(row).toEqual(prior);
      }
    }
  });
});
