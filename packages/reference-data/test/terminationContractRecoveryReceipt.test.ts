import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/termination-contract-recovery.json';

const acceptedIds = ['gsis:00-0039416', 'gsis:00-0040054', 'gsis:00-0040450'];
const unresolvedIds = [
  'gsis:00-0036664',
  'gsis:00-0037041',
  'gsis:00-0040408',
  'gsis:00-0041311',
];

describe('pre-cutoff termination contract recovery receipt', () => {
  it('pins the July archive and wire termination evidence', () => {
    expect(receipt.version).toBe(1);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.julyArchive).toEqual({
      archiveDate: '2026-07-15',
      sourceId: 'nflverse-historical-contracts-2026-07-15',
      sha256:
        '73d3ac133a1c2987d73cc37e1af15b5140702c46a1e4f15c87a907eaf34625fe',
    });
    expect(receipt.method).toBe(
      'precutoff_wayback_otc_schedule_plus_july_active_contract_fingerprint',
    );
  });

  it('accepts only the three exact pre-cutoff schedules and leaves four unresolved', () => {
    expect(receipt.summary).toEqual({
      targetCount: 7,
      recoveredCount: 3,
      unresolvedCount: 4,
    });
    expect(receipt.recovered.map((row) => row.referencePlayerId)).toEqual(
      acceptedIds,
    );
    expect(receipt.unresolved.map((row) => row.referencePlayerId)).toEqual(
      unresolvedIds,
    );
  });

  it('requires every accepted row to match one July active contract and expose complete current economics', () => {
    for (const row of receipt.recovered) {
      expect(row.julyActiveContract).not.toBeNull();
      expect(
        row.captureTimestamp.localeCompare('20260805235959'),
      ).toBeLessThanOrEqual(0);
      expect(row.seasonEconomics.some((season) => season.season === 2026)).toBe(
        true,
      );
      expect(
        row.seasonEconomics.find((season) => season.season === 2026)?.capNumber,
      ).not.toBeNull();
      expect(
        row.seasonEconomics.find((season) => season.season === 2026)?.cashPaid,
      ).not.toBeNull();
    }
  });
});
