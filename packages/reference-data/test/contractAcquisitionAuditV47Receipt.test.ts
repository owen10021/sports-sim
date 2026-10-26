import { describe, expect, it } from 'vitest';
import v46 from '../data/2026-preseason/contract-acquisition-audit-v46.json';
import v47 from '../data/2026-preseason/contract-acquisition-audit-v47.json';

const derivableGuaranteeIds = new Set([
  'gsis:00-0041169',
  'gsis:00-0041255',
  'gsis:00-0041424',
  'gsis:00-0041454',
  'gsis:00-0041458',
]);

describe('contract acquisition audit V47 Madden-style guarantee allocation policy', () => {
  it('does not block materialization when aggregate guarantee and signing bonus already define the gameplay allocation', () => {
    expect(v47.version).toBe(47);
    expect(v47.cutoff).toBe(v46.cutoff);
    expect(v47.summary).toEqual({
      total: 2927,
      ready: 2655,
      sourceBlocked: 272,
      capabilityBlocked: 0,
    });

    const before = new Map(
      v46.results.map((row) => [row.referencePlayerId, row]),
    );
    let advanced = 0;
    for (const row of v47.results) {
      const prior = before.get(row.referencePlayerId);
      expect(prior).toBeDefined();
      if (derivableGuaranteeIds.has(row.referencePlayerId)) {
        expect(prior).toMatchObject({
          status: 'source_blocked',
          reasons: [{ code: 'guarantee_allocation_unresolved' }],
        });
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
    expect(advanced).toBe(5);
  });
});
