import { describe, expect, it } from 'vitest';
import v36 from '../data/2026-preseason/contract-acquisition-audit-v36.json';
import v37 from '../data/2026-preseason/contract-acquisition-audit-v37.json';
import recovery from '../data/2026-preseason/giants-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0041140', 'gsis:00-0041144'];
const unrecoveredId = 'gsis:00-0041578';

describe('contract acquisition audit V37 receipt', () => {
  it('recovers only the two pre-cutoff Giants UDFA contracts with agreeing frozen evidence', () => {
    expect(v37.version).toBe(37);
    expect(v37.cutoff).toBe(v36.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v36.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v37.results.filter(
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
      v37.results.find((r) => r.referencePlayerId === unrecoveredId),
    ).toEqual(before.get(unrecoveredId));
    expect(v37.summary).toEqual({
      total: 2927,
      ready: 1622,
      sourceBlocked: 348,
      capabilityBlocked: 957,
    });
    expect(v37.reasonCounts.current_season_economics_missing).toBe(215);
    expect(v37.productionSeedBlocked).toBe(true);
  });

  it('pins the two Giants UDFA fingerprints', () => {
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
      'Anquin Barnes': [3130000, 30000, 130000, 100000],
      'Ryan Schernecke': [3135000, 35000, 282500, 247500],
    });
  });
});
