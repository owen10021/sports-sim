import { describe, expect, it } from 'vitest';
import v40 from '../data/2026-preseason/contract-acquisition-audit-v40.json';
import v41 from '../data/2026-preseason/contract-acquisition-audit-v41.json';
import recovery from '../data/2026-preseason/texans-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041302',
  'gsis:00-0041308',
  'gsis:00-0041309',
  'gsis:00-0041312',
];
const conflictingId = 'gsis:00-0041313';

describe('contract acquisition audit V41 receipt', () => {
  it('recovers only the four Texans UDFAs with non-conflicting frozen evidence', () => {
    expect(v41.version).toBe(41);
    expect(v41.cutoff).toBe(v40.cutoff);
    expect(recovery.results.map((r) => r.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(v40.results.map((r) => [r.referencePlayerId, r]));
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((x) => x.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v41.results.filter(
      (r) =>
        JSON.stringify(r) !== JSON.stringify(before.get(r.referencePlayerId)),
    );
    expect(changed).toHaveLength(4);
    expect(
      changed.every(
        (r) =>
          expectedIds.includes(r.referencePlayerId) &&
          r.status === 'ready' &&
          r.reasons.length === 0,
      ),
    ).toBe(true);
    expect(
      v41.results.find((r) => r.referencePlayerId === conflictingId),
    ).toEqual(before.get(conflictingId));
    expect(v41.summary).toEqual({
      total: 2927,
      ready: 1633,
      sourceBlocked: 337,
      capabilityBlocked: 957,
    });
    expect(v41.reasonCounts.current_season_economics_missing).toBe(204);
    expect(v41.productionSeedBlocked).toBe(true);
  });

  it('pins the four evidence-clean Texans UDFA fingerprints', () => {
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
      'Dominic Bailey': [3110000, 10000, 160000, 150000],
      'Treyvhon Saunders': [3105000, 5000, 10000, 5000],
      'Daniel Sobkowicz': [3110000, 10000, 110000, 100000],
      'Noah Whittington': [3120000, 20000, 267500, 247500],
    });
  });
});
