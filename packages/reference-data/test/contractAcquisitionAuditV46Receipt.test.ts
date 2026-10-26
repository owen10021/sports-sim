import { describe, expect, it } from 'vitest';
import v45 from '../data/2026-preseason/contract-acquisition-audit-v45.json';
import v46 from '../data/2026-preseason/contract-acquisition-audit-v46.json';

const cutoffStateCodes = new Set([
  'active_contract_club_mismatch',
  'post_cutoff_contract_state_requires_rewind',
]);

describe('contract acquisition audit V46 cutoff-state normalization policy', () => {
  it('uses the authoritative August 5 membership when economics are already defensible', () => {
    expect(v46.version).toBe(46);
    expect(v46.cutoff).toBe(v45.cutoff);
    expect(v46.summary).toEqual({
      total: 2927,
      ready: 2650,
      sourceBlocked: 277,
      capabilityBlocked: 0,
    });

    const before = new Map(
      v45.results.map((row) => [row.referencePlayerId, row]),
    );
    let advanced = 0;
    for (const row of v46.results) {
      const prior = before.get(row.referencePlayerId);
      expect(prior).toBeDefined();
      const priorCodes = prior?.reasons.map((reason) => reason.code) ?? [];
      const cutoffOnly =
        prior?.status === 'source_blocked' &&
        priorCodes.length > 0 &&
        priorCodes.every((code) => cutoffStateCodes.has(code));
      if (cutoffOnly) {
        expect(row).toEqual({
          referencePlayerId: row.referencePlayerId,
          status: 'ready',
          reasons: [],
        });
        advanced += 1;
      } else {
        expect(row).toEqual(prior);
      }
    }
    expect(advanced).toBe(59);
  });
});
