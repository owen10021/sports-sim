import { describe, expect, it } from 'vitest';
import { parsePreseasonAcquisitionSourceManifestV1 } from '../src/sourceManifest';
import sourceManifestJson from '../data/2026-preseason/source-manifest.json';

describe('post-cutoff historical roster anchor', () => {
  it('declares a dated later roster anchor for fail-closed reverse reconstruction', () => {
    const manifest =
      parsePreseasonAcquisitionSourceManifestV1(sourceManifestJson);
    const acquisition =
      manifest.clubAcquisition as typeof manifest.clubAcquisition & {
        readonly historicalRosterAnchorSourceId?: string;
      };

    expect(acquisition.historicalStateMethod).toBe(
      'post_cutoff_anchor_reverse_dated_transactions',
    );
    expect(acquisition.historicalRosterAnchorSourceId).toBe(
      'nflverse-roster-archive-2026-08-15',
    );

    const anchor = manifest.sources.find(
      (source) =>
        source.sourceId === acquisition.historicalRosterAnchorSourceId,
    );
    expect(anchor).toMatchObject({
      role: 'historical_roster_anchor',
      kind: 'stat_reference',
    });
    expect(Date.parse(anchor!.effectiveAt)).toBeGreaterThan(
      Date.parse(manifest.cutoff),
    );
  });

  it('still rejects post-cutoff effectiveAt on non-anchor source roles', () => {
    const bad = structuredClone(sourceManifestJson) as Record<
      string,
      unknown
    > & {
      sources: Array<Record<string, unknown>>;
    };
    bad.sources[0]!.effectiveAt = '2026-08-06T00:00:00-04:00';

    expect(() => parsePreseasonAcquisitionSourceManifestV1(bad)).toThrow(
      /after the preseason cutoff/i,
    );
  });
});
