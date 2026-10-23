import { describe, expect, it } from 'vitest';
import v17 from '../data/2026-preseason/contract-acquisition-audit-v17.json';
import v18 from '../data/2026-preseason/contract-acquisition-audit-v18.json';
import recovery from '../data/2026-preseason/chargers-contract-recovery-v1.json';

describe('contract acquisition audit V18 receipt', () => {
  it('recovers only the thirteen Chargers rookie contracts with pinned evidence', () => {
    expect(v18.version).toBe(18);
    expect(v18.cutoff).toBe(v17.cutoff);
    expect(recovery.results).toHaveLength(13);
    const ids = new Set(recovery.results.map((row) => row.referencePlayerId));
    expect([...ids].sort()).toEqual([
      'gsis:00-0041371',
      'gsis:00-0041372',
      'gsis:00-0041374',
      'gsis:00-0041375',
      'gsis:00-0041377',
      'gsis:00-0041378',
      'gsis:00-0041380',
      'gsis:00-0041382',
      'gsis:00-0041384',
      'gsis:00-0041385',
      'gsis:00-0041386',
      'gsis:00-0041452',
      'gsis:00-0041544',
    ]);
    const before = new Map(
      v17.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of ids) {
      const prior = before.get(id);
      expect(prior?.status).toBe('source_blocked');
      expect(prior?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v18.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(13);
    expect(
      changed.every(
        (row) =>
          ids.has(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v18.summary).toEqual({
      total: 2927,
      ready: 1511,
      sourceBlocked: 459,
      capabilityBlocked: 957,
    });
    expect(v18.reasonCounts.current_season_economics_missing).toBe(326);
    expect(v18.reasonCounts.guarantee_allocation_unresolved).toBe(5);
    const mesidor = recovery.results.find(
      (row) => row.referencePlayerId === 'gsis:00-0041371',
    );
    expect(mesidor).toMatchObject({
      contractKind: 'drafted_rookie',
      contractYears: 4,
      totalValue: 20456392,
      totalGuaranteed: 20456392,
      signingBonus: 11337376,
    });
    expect(
      mesidor?.seasonEconomics.map((season) => [
        season.season,
        season.capCharge,
        season.cash,
      ]),
    ).toEqual([
      [2026, 3719344, 12222376],
      [2027, 4649180, 1814836],
      [2028, 5579016, 2744672],
      [2029, 6508852, 3674508],
    ]);
    const world = recovery.results.find(
      (row) => row.referencePlayerId === 'gsis:00-0041372',
    );
    expect(world).toMatchObject({
      totalValue: 3119000,
      totalGuaranteed: 534000,
      signingBonus: 19000,
      guaranteedBaseSalary: 515000,
    });
    expect(recovery.sources.map((source) => source.sourceSha256)).toEqual([
      '6c04c2a10ea073019c5151c4f4aa45ddef94a38a9eeec795bd9aa7e0a938cbbd',
      '49ad672ad145be82a679e7cf29dc61b2738a1f9a42f0d30769eb7704f4819d21',
    ]);
    expect(v18.productionSeedBlocked).toBe(true);
  });
});
