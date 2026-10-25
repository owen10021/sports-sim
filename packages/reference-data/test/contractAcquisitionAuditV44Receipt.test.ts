import { describe, expect, it } from 'vitest';
import v43 from '../data/2026-preseason/contract-acquisition-audit-v43.json';
import v44 from '../data/2026-preseason/contract-acquisition-audit-v44.json';

const retiredCode = 'future_guarantee_present';

describe('contract acquisition audit V44 nominal future-guarantee policy', () => {
  it('retires future-guarantee accounting trivia without clearing unrelated blockers', () => {
    expect(v44.version).toBe(44);
    expect(v44.cutoff).toBe(v43.cutoff);
    expect(v44.summary).toEqual({
      total: 2927,
      ready: 2211,
      sourceBlocked: 336,
      capabilityBlocked: 380,
    });
    expect('future_guarantee_present' in v44.reasonCounts).toBe(false);
    expect(v44.productionSeedBlocked).toBe(true);

    const before = new Map(v43.results.map((r) => [r.referencePlayerId, r]));
    for (const row of v44.results) {
      const prior = before.get(row.referencePlayerId);
      expect(prior).toBeDefined();
      if (prior?.status !== 'capability_blocked') {
        expect(row).toEqual(prior);
        continue;
      }
      const remaining = prior.reasons.filter(
        (reason) => reason.code !== retiredCode,
      );
      expect(row.reasons).toEqual(remaining);
      expect(row.status).toBe(
        remaining.length === 0 ? 'ready' : 'capability_blocked',
      );
    }
  });
});
