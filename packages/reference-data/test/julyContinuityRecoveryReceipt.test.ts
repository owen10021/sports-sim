import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import receipt from '../data/2026-preseason/july-continuity-recovery.json';

const sha = (path: string) =>
  createHash('sha256')
    .update(readFileSync(new URL(path, import.meta.url)))
    .digest('hex');

describe('July continuity recovery receipt', () => {
  it('pins the exact pre-cutoff archive evidence and accepts only the unambiguous bridge', () => {
    expect(receipt.version).toBe(1);
    expect(receipt.cutoff).toBe('2026-08-05T23:59:59-04:00');
    expect(receipt.source.auditV9Sha256).toBe(
      sha('../data/2026-preseason/contract-acquisition-audit-v9.json'),
    );
    expect(receipt.summary).toEqual({
      examined: 4,
      recovered: 1,
      unresolved: 3,
    });
    expect(receipt.recovered.map((row) => row.referencePlayerId)).toEqual([
      'gsis:00-0032156',
    ]);
    expect(receipt.recovered[0]).toMatchObject({
      referenceClubId: 'nfl-atl',
      captureTimestamp: '20260514135014',
      pageSha256:
        '838c9f2d396663591652dc6c691a98d52ffbcc4d78b0f0f08cfccbdf27ee0985',
      seasonEconomics: [
        {
          season: 2026,
          team: 'Falcons',
          baseSalary: 1_300_000,
          capNumber: 1_075_000,
          cashPaid: 1_300_000,
        },
      ],
    });
  });

  it('fails closed on missing captures and post-cutoff state that still needs rewind', () => {
    expect(receipt.unresolved).toEqual([
      {
        referencePlayerId: 'gsis:00-0035251',
        reason: 'no_pre_cutoff_archive_capture',
      },
      {
        referencePlayerId: 'gsis:00-0038632',
        reason: 'no_pre_cutoff_archive_capture',
      },
      {
        referencePlayerId: 'gsis:00-0040036',
        reason: 'post_cutoff_contract_state_requires_rewind',
      },
    ]);
  });
});
