import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/wire-contract-continuity.json';

const preservedIds = [
  'gsis:00-0033109',
  'gsis:00-0035686',
  'gsis:00-0037321',
  'gsis:00-0037753',
  'gsis:00-0037756',
  'gsis:00-0038685',
  'gsis:00-0038735',
  'gsis:00-0039389',
  'gsis:00-0040069',
  'gsis:00-0040577',
];
const rewindIds = [
  'gsis:00-0036664',
  'gsis:00-0037041',
  'gsis:00-0039416',
  'gsis:00-0040054',
  'gsis:00-0040408',
  'gsis:00-0040450',
  'gsis:00-0041311',
];

describe('wire-backed contract continuity receipt', () => {
  it('pins the secondary transaction pages and both surrounding contract archives', () => {
    expect(receipt.version).toBe(1);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.transactionEvidence.pages).toHaveLength(8);
    expect(receipt.transactionEvidence.pages.map((page) => page.date)).toEqual([
      '2026-08-06',
      '2026-08-07',
      '2026-08-08',
      '2026-08-09',
      '2026-08-10',
      '2026-08-11',
      '2026-08-13',
      '2026-08-14',
    ]);
    expect(receipt.archiveEvidence).toEqual({
      before: {
        archiveDate: '2026-07-15',
        sourceId: 'nflverse-historical-contracts-2026-07-15',
        sha256:
          '73d3ac133a1c2987d73cc37e1af15b5140702c46a1e4f15c87a907eaf34625fe',
      },
      after: {
        archiveDate: '2026-08-15',
        sourceId: 'nflverse-historical-contracts-2026-08-15',
        sha256:
          '4ed22d3f4e342db984ec85a8d085e03cacc9917e9eb10bbd367d4a7c019a05dd',
      },
    });
  });

  it('partitions all 17 wire-only cutoff players into proven continuity or rewind-required', () => {
    expect(receipt.summary).toEqual({
      discoveredPlayerCount: 17,
      transactionEventCount: 22,
      preservedContinuityCount: 10,
      rewindRequiredCount: 7,
    });
    expect(receipt.preserved.map((row) => row.referencePlayerId)).toEqual(
      preservedIds,
    );
    expect(receipt.requiresRewind.map((row) => row.referencePlayerId)).toEqual(
      rewindIds,
    );
    const all = [...preservedIds, ...rewindIds];
    expect(new Set(all).size).toBe(17);
  });

  it('requires identical single active-contract fingerprints on both sides for every preserved player', () => {
    for (const row of receipt.preserved) {
      expect(row.beforeActiveContracts).toHaveLength(1);
      expect(row.afterActiveContracts).toHaveLength(1);
      expect(row.beforeActiveContracts).toEqual(row.afterActiveContracts);
      expect(row.events.length).toBeGreaterThan(0);
    }
    for (const row of receipt.requiresRewind) {
      expect(row.events.length).toBeGreaterThan(0);
      expect(row.events.some((event) => /waiver/i.test(event.section))).toBe(
        true,
      );
    }
  });
});
