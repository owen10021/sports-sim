import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import rosterAnchor from '../data/2026-preseason/roster-anchor-2026-08-15.json';
import datedTransactions from '../data/2026-preseason/transactions-2026-08-06-to-15.json';
import identityReview from '../data/2026-preseason/transaction-identity-review.json';
import cutoffRecovery from '../data/2026-preseason/cutoff-membership-recovery.json';
import preCutoffTransactions from '../data/2026-preseason/transactions-2026-01-01-to-08-05.json';
import { reconstructPreseasonMembership } from '../src/preseasonAcquisition';

const CUTOFF = '2026-08-05T23:59:59-04:00';

describe('preseason acquisition reconstruction', () => {
  it('freezes one deterministic identity receipt for every Aug. 6-14 roster participant', () => {
    expect(identityReview.version).toBe(1);
    expect(identityReview.cutoff).toBe(CUTOFF);
    expect(identityReview.anchorBoundary).toEqual({
      anchorAsOf: '2026-08-15T15:42:10Z',
      reverseThroughDate: '2026-08-14',
      excludedDate: '2026-08-15',
    });
    expect(identityReview.resolutions).toHaveLength(254);

    const keys = identityReview.resolutions.map(
      (row) => `${row.transactionRecordId}:${row.participantIndex}`,
    );
    expect(new Set(keys).size).toBe(254);
    expect(
      identityReview.resolutions.every(
        (row) => row.sourceIds.length > 0 && row.referencePlayerId.length > 0,
      ),
    ).toBe(true);
  });

  it('freezes a bounded cutoff-recovery receipt backed by the complete pre-cutoff ledger', () => {
    expect(cutoffRecovery.version).toBe(1);
    expect(cutoffRecovery.cutoff).toBe(CUTOFF);
    expect(cutoffRecovery.recoveries).toHaveLength(30);
    expect(
      new Set(cutoffRecovery.recoveries.map((row) => row.referencePlayerId))
        .size,
    ).toBe(30);
    expect(preCutoffTransactions.range).toEqual({
      startDate: '2026-01-01',
      endDate: '2026-08-05',
    });
    expect(preCutoffTransactions.records).toHaveLength(1039);

    const frozenLedgerBytes = readFileSync(
      new URL(
        '../data/2026-preseason/transactions-2026-01-01-to-08-05.json',
        import.meta.url,
      ),
    );
    const ledgerSource = cutoffRecovery.sources.find(
      (source) => source.sourceId === 'espn-transactions-2026-01-01-to-08-05',
    );
    expect(ledgerSource?.sha256).toBe(
      createHash('sha256').update(frozenLedgerBytes).digest('hex'),
    );
  });

  it('reconstructs the exact Aug. 5 membership boundary with no hidden identity or replay gaps', () => {
    const result = reconstructPreseasonMembership(
      rosterAnchor,
      datedTransactions,
      identityReview,
      { cutoffRecovery, preCutoffTransactions },
    );

    expect(result.cutoff).toBe(CUTOFF);
    expect(result.sourceRecordCount).toBe(120);
    expect(result.atomicParticipantCount).toBe(254);
    expect(result.unsupportedClauses).toEqual([]);
    expect(result.identityUnresolved).toEqual([]);
    expect(result.identityAmbiguous).toEqual([]);
    expect(result.replay.unresolved).toEqual([]);
    expect(result.replay.ignoredTransactionIds).toEqual([]);
    expect(result.recoveryAppliedPlayerIds).toHaveLength(30);
    expect(new Set(result.recoveryAppliedPlayerIds).size).toBe(30);
    expect(
      result.appliedTransactionDates.every((date) => date <= '2026-08-14'),
    ).toBe(true);
  });

  it('rejects cutoff recovery that targets a player without an unresolved replay gap', () => {
    const invalidRecovery = structuredClone(cutoffRecovery);
    invalidRecovery.recoveries[0]!.referencePlayerId = 'gsis:not-a-replay-gap';

    expect(() =>
      reconstructPreseasonMembership(
        rosterAnchor,
        datedTransactions,
        identityReview,
        { cutoffRecovery: invalidRecovery, preCutoffTransactions },
      ),
    ).toThrow(/replay gap/i);
  });

  it('rejects a transaction-backed recovery whose claimed membership disagrees with the frozen transaction', () => {
    const invalidRecovery = structuredClone(cutoffRecovery);
    const transactionBacked = invalidRecovery.recoveries.find(
      (row) => row.method === 'latest_pre_cutoff_transaction',
    )!;
    transactionBacked.membership = { clubId: 'nfl-fake', status: 'active' };

    expect(() =>
      reconstructPreseasonMembership(
        rosterAnchor,
        datedTransactions,
        identityReview,
        { cutoffRecovery: invalidRecovery, preCutoffTransactions },
      ),
    ).toThrow(/transaction.*membership/i);
  });

  it('is byte-stable across repeated reconstruction', () => {
    const a = reconstructPreseasonMembership(
      rosterAnchor,
      datedTransactions,
      identityReview,
      { cutoffRecovery, preCutoffTransactions },
    );
    const b = reconstructPreseasonMembership(
      structuredClone(rosterAnchor),
      structuredClone(datedTransactions),
      structuredClone(identityReview),
      {
        cutoffRecovery: structuredClone(cutoffRecovery),
        preCutoffTransactions: structuredClone(preCutoffTransactions),
      },
    );
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
