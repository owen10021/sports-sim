import { describe, expect, it } from 'vitest';
import v47 from '../data/2026-preseason/contract-acquisition-audit-v47.json';
import v48 from '../data/2026-preseason/contract-acquisition-audit-v48.json';

describe('contract acquisition audit V48 production-boundary history policy', () => {
  it('does not block a defensible Madden-style contract solely because its historical signing source is absent', () => {
    expect(v48.version).toBe(48);
    expect(v48.cutoff).toBe(v47.cutoff);
    expect(v48.summary).toEqual({
      total: 2927,
      ready: 2724,
      sourceBlocked: 203,
      capabilityBlocked: 0,
    });

    const before = new Map(
      v47.results.map((row) => [row.referencePlayerId, row]),
    );
    let advanced = 0;
    for (const row of v48.results) {
      const prior = before.get(row.referencePlayerId);
      expect(prior).toBeDefined();
      if (
        prior?.status === 'source_blocked' &&
        prior.reasons.length === 1 &&
        prior.reasons[0]?.code === 'historical_contract_source_missing'
      ) {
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
    expect(advanced).toBe(69);
  });
});
