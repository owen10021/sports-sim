import { describe, expect, it } from 'vitest';
import v34 from '../data/2026-preseason/contract-acquisition-audit-v34.json';
import v35 from '../data/2026-preseason/contract-acquisition-audit-v35.json';
import recovery from '../data/2026-preseason/cardinals-contract-recovery-v1.json';

const expectedIds = ['gsis:00-0041364', 'gsis:00-0041367', 'gsis:00-0041369'];

describe('contract acquisition audit V35 receipt', () => {
  it('recovers only the three Cardinals rookies with agreeing frozen evidence', () => {
    expect(v35.version).toBe(35);
    expect(v35.cutoff).toBe(v34.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v34.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v35.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(3);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v35.summary).toEqual({
      total: 2927,
      ready: 1618,
      sourceBlocked: 352,
      capabilityBlocked: 957,
    });
    expect(v35.reasonCounts.current_season_economics_missing).toBe(219);
    expect(v35.productionSeedBlocked).toBe(true);
  });

  it('pins the three Cardinals UDFA fingerprints', () => {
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
      'Elijah Culp': [3125000, 25000, 272500, 247500],
      'Cameron Robertson': [3120000, 20000, 265000, 245000],
      'Damonic Williams': [3140000, 40000, 215000, 175000],
    });
  });
});
