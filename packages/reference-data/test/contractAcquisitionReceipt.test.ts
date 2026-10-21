import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/contract-acquisition-audit.json';

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

describe('frozen preseason contract acquisition audit receipt', () => {
  it('pins the exact Aug. 5 universe and archived contract source', () => {
    expect(receipt.version).toBe(1);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.source).toEqual({
      sourceId: 'nflverse-historical-contracts-2026-08-15',
      locator:
        'https://github.com/nflverse/nflverse-data-archives/releases/download/archive-2026-08-15/historical_contracts.rds',
      sha256:
        '4ed22d3f4e342db984ec85a8d085e03cacc9917e9eb10bbd367d4a7c019a05dd',
    });
    expect(receipt.membershipSource).toEqual({
      reconstructedMemberCount: 2927,
      postCutoffTouchedPlayerCount: 110,
      contractSourceResolvedPlayerCount: 2858,
      contractSourceMissingPlayerCount: 69,
    });
  });

  it('freezes the measured ready/source/capability split', () => {
    expect(receipt.summary).toEqual({
      total: 2927,
      ready: 618,
      sourceBlocked: 834,
      capabilityBlocked: 1475,
    });
    expect(receipt.productionSeedBlocked).toBe(true);
    expect(receipt.results).toHaveLength(2927);
  });

  it('recomputes the summary and reason counts from the frozen per-player results', () => {
    const ids = receipt.results.map((row) => row.referencePlayerId);
    expect(new Set(ids).size).toBe(receipt.results.length);
    expect(ids).toEqual([...ids].sort(compareText));

    const summary = {
      total: receipt.results.length,
      ready: receipt.results.filter((row) => row.status === 'ready').length,
      sourceBlocked: receipt.results.filter(
        (row) => row.status === 'source_blocked',
      ).length,
      capabilityBlocked: receipt.results.filter(
        (row) => row.status === 'capability_blocked',
      ).length,
    };
    expect(summary).toEqual(receipt.summary);

    const reasonCounts: Record<string, number> = {};
    for (const row of receipt.results) {
      if (row.status === 'ready') expect(row.reasons).toEqual([]);
      for (const reason of row.reasons) {
        reasonCounts[reason.code] = (reasonCounts[reason.code] ?? 0) + 1;
      }
    }
    expect(reasonCounts).toEqual(receipt.reasonCounts);

    const blocking = [...new Set(Object.keys(reasonCounts))].sort(compareText);
    expect(receipt.blockingReasonCodes).toEqual(blocking);
  });
});
