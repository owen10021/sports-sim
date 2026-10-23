import { describe, expect, it } from 'vitest';
import v20 from '../data/2026-preseason/contract-acquisition-audit-v20.json';
import v21 from '../data/2026-preseason/contract-acquisition-audit-v21.json';
import recovery from '../data/2026-preseason/broncos-contract-recovery-v1.json';
const expectedIds = [
  'gsis:00-0041289',
  'gsis:00-0041292',
  'gsis:00-0041293',
  'gsis:00-0041294',
  'gsis:00-0041295',
  'gsis:00-0041298',
  'gsis:00-0041299',
  'gsis:00-0041301',
];
describe('contract acquisition audit V21 receipt', () => {
  it('recovers only the eight evidence-clean Broncos UDFA contracts', () => {
    expect(v21.version).toBe(21);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v20.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v21.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(8);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v21.summary).toEqual({
      total: 2927,
      ready: 1541,
      sourceBlocked: 429,
      capabilityBlocked: 957,
    });
    expect(v21.reasonCounts.current_season_economics_missing).toBe(296);
    expect(v21.productionSeedBlocked).toBe(true);
  });
});
