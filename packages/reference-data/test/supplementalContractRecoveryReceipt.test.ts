import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/supplemental-contract-recovery.json';

const sha256Pattern = /^[0-9a-f]{64}$/;

describe('frozen supplemental contract recovery receipt', () => {
  it('freezes only accepted live and pre-cutoff Wayback recoveries', () => {
    expect(receipt.version).toBe(1);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.summary).toEqual({
      liveAccepted: 251,
      waybackAccepted: 22,
      totalAccepted: 273,
    });
    expect(receipt.liveAccepted).toHaveLength(251);
    expect(receipt.waybackAccepted).toHaveLength(22);
    expect(receipt.sources.liveOtc.accepted).toBe(251);
    expect(receipt.sources.waybackOtc.accepted).toBe(22);
    expect(receipt.sources.waybackOtc.throttledLookupCount).toBe(260);
    expect(receipt.sources.waybackOtc.throttlingIsNotMissingEvidence).toBe(
      true,
    );
  });

  it('keeps all accepted identities unique and source-addressable', () => {
    const all = [...receipt.liveAccepted, ...receipt.waybackAccepted];
    const ids = all.map((row) => row.referencePlayerId);
    expect(new Set(ids).size).toBe(273);

    for (const row of receipt.liveAccepted) {
      expect(row.recovery.status).toBe('recovered');
      expect(row.sourceUrl).toMatch(/^https:\/\/overthecap\.com\/player\//);
      expect(row.retrievalUrl).toMatch(
        /^https:\/\/r\.jina\.ai\/https:\/\/overthecap\.com\/player\//,
      );
      expect(row.pageSha256).toMatch(sha256Pattern);
      expect(row.expectedFingerprint.years).toBeGreaterThan(0);
      expect(row.recovery.seasonEconomics.length).toBeGreaterThan(0);
    }

    for (const row of receipt.waybackAccepted) {
      expect(row.recovery.status).toBe('recovered');
      expect(row.captureTimestamp).toMatch(/^2026\d{10}$/);
      expect(row.captureTimestamp <= '20260805235959').toBe(true);
      expect(row.archiveUrl).toContain(row.captureTimestamp);
      expect(row.pageSha256).toMatch(sha256Pattern);
      expect(row.expectedFingerprint.years).toBeGreaterThan(0);
      expect(row.recovery.seasonEconomics.length).toBeGreaterThan(0);
    }
  });

  it('preserves material season economics on every accepted row', () => {
    for (const row of [...receipt.liveAccepted, ...receipt.waybackAccepted]) {
      for (const season of row.recovery.seasonEconomics) {
        expect(Number.isSafeInteger(season.season)).toBe(true);
        expect(season.team.length).toBeGreaterThan(0);
        expect(season.baseSalary).not.toBeNull();
        expect(season.capNumber).not.toBeNull();
        expect(season.cashPaid).not.toBeNull();
      }
    }
  });
});
