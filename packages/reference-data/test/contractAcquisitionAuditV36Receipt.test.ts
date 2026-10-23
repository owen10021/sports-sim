import { describe, expect, it } from 'vitest';
import v35 from '../data/2026-preseason/contract-acquisition-audit-v35.json';
import v36 from '../data/2026-preseason/contract-acquisition-audit-v36.json';
import recovery from '../data/2026-preseason/fortyniners-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0041358', 'gsis:00-0041362'];
const unrecoveredId = 'gsis:00-0041359';

describe('contract acquisition audit V36 receipt', () => {
  it('recovers only the two 49ers rookies with agreeing frozen evidence', () => {
    expect(v36.version).toBe(36);
    expect(v36.cutoff).toBe(v35.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v35.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v36.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(2);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(
      v36.results.find((r) => r.referencePlayerId === unrecoveredId),
    ).toEqual(before.get(unrecoveredId));
    expect(v36.summary).toEqual({
      total: 2927,
      ready: 1620,
      sourceBlocked: 350,
      capabilityBlocked: 957,
    });
    expect(v36.reasonCounts.current_season_economics_missing).toBe(217);
    expect(v36.productionSeedBlocked).toBe(true);
  });

  it('pins the two 49ers UDFA fingerprints', () => {
    const actual = Object.fromEntries(
      recovery.results.map((r) => [
        r.displayName,
        [
          r.totalValue,
          r.signingBonus,
          r.totalGuaranteed,
          r.guaranteedBaseSalary,
        ],
      ]),
    );
    expect(actual).toEqual({
      'Bryson Eason': [3125000, 25000, 272500, 247500],
      'Jalen Stroman': [3110000, 10000, 60000, 50000],
    });
  });
});
