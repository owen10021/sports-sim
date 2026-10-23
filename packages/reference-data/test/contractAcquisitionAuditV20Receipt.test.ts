import { describe, expect, it } from 'vitest';
import v19 from '../data/2026-preseason/contract-acquisition-audit-v19.json';
import v20 from '../data/2026-preseason/contract-acquisition-audit-v20.json';
import recovery from '../data/2026-preseason/vikings-contract-recovery-v1.json';

const expectedIds = [
  'gsis:00-0041342', // Dillon Bell
  'gsis:00-0041351', // Tomas Rimac
  'gsis:00-0041353', // Cam'Ron Stewart
  'gsis:00-0041355', // Arden Walker
  'gsis:00-0041431', // Bangally Kamara
  'gsis:00-0041432', // Smith Vilbert
  'gsis:00-0041475', // Trayvon Rudolph
  'gsis:00-0041481', // Terrill Davis
];

describe('contract acquisition audit V20 receipt', () => {
  it('recovers only the eight evidence-clean Vikings rookie contracts', () => {
    expect(v20.version).toBe(20);
    expect(v20.cutoff).toBe(v19.cutoff);
    expect(recovery.results.map((row) => row.referencePlayerId).sort()).toEqual(
      expectedIds,
    );
    const before = new Map(
      v19.results.map((row) => [row.referencePlayerId, row]),
    );
    for (const id of expectedIds) {
      expect(before.get(id)?.status).toBe('source_blocked');
      expect(before.get(id)?.reasons.map((reason) => reason.code)).toEqual([
        'current_season_economics_missing',
      ]);
    }
    const changed = v20.results.filter(
      (row) =>
        JSON.stringify(row) !==
        JSON.stringify(before.get(row.referencePlayerId)),
    );
    expect(changed).toHaveLength(8);
    expect(
      changed.every(
        (row) =>
          expectedIds.includes(row.referencePlayerId) &&
          row.status === 'ready' &&
          row.reasons.length === 0,
      ),
    ).toBe(true);
    expect(v20.summary).toEqual({
      total: 2927,
      ready: 1533,
      sourceBlocked: 437,
      capabilityBlocked: 957,
    });
    expect(v20.reasonCounts.current_season_economics_missing).toBe(304);
    expect(recovery.sources.map((source) => source.sourceSha256)).toEqual([
      'aad81405383af64041ce1f89c15c5c606696acb771abb3ee3f029deb18194d11',
      '47679275621fa71b1478dcc4055896ef6fac4ef788c14ebedc118b7d2ae59b2e',
    ]);
    expect(v20.productionSeedBlocked).toBe(true);
  });
});
