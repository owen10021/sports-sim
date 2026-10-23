import { describe, expect, it } from 'vitest';
import v21 from '../data/2026-preseason/contract-acquisition-audit-v21.json';
import v22 from '../data/2026-preseason/contract-acquisition-audit-v22.json';
import recovery from '../data/2026-preseason/rams-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0041417', 'gsis:00-0041418'];

describe('contract acquisition audit V22 receipt', () => {
  it('recovers only the two Rams rookie contracts with agreeing frozen evidence', () => {
    expect(v22.version).toBe(22);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(
      v21.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v22.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(2);
    expect(
      changed.every(
        (row) =>
          expectedIds.includes(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v22.summary).toEqual({
      total: 2927,
      ready: 1543,
      sourceBlocked: 427,
      capabilityBlocked: 957,
    });
    expect(v22.reasonCounts.current_season_economics_missing).toBe(294);
    expect(v22.productionSeedBlocked).toBe(true);
  });
});
