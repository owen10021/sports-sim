import { describe, expect, it } from 'vitest';
import v18 from '../data/2026-preseason/contract-acquisition-audit-v18.json';
import v19 from '../data/2026-preseason/contract-acquisition-audit-v19.json';
import recovery from '../data/2026-preseason/raiders-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0040996',
  'gsis:00-0040997',
  'gsis:00-0040998',
  'gsis:00-0040999',
  'gsis:00-0041000',
  'gsis:00-0041002',
  'gsis:00-0041004',
  'gsis:00-0041006',
  'gsis:00-0041014',
  'gsis:00-0041016',
  'gsis:00-0041017',
  'gsis:00-0041018',
  'gsis:00-0041562',
  'gsis:00-0041582',
];

describe('contract acquisition audit V19 receipt', () => {
  it('recovers only the fourteen Raiders rookie contracts with pinned evidence', () => {
    expect(v19.version).toBe(19);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(
      v18.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v19.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(14);
    expect(
      changed.every(
        (row) =>
          expectedIds.includes(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v19.summary).toEqual({
      total: 2927,
      ready: 1525,
      sourceBlocked: 445,
      capabilityBlocked: 957,
    });
    expect(v19.reasonCounts.current_season_economics_missing).toBe(312);
    expect(v19.productionSeedBlocked).toBe(true);
  });
});
