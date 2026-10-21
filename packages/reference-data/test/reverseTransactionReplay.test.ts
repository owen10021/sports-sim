import { describe, expect, it } from 'vitest';
import {
  reverseMembershipFromAnchor,
  type ReverseMembershipTransaction,
} from '../src/reverseTransactionReplay';
import type { HistoricalMembership } from '../src/transactionReplay';

const membership = (
  playerId: string,
  clubId: string,
  status: HistoricalMembership['status'] = 'active',
): HistoricalMembership => ({
  playerId,
  clubId,
  status,
  sourceIds: ['anchor'],
});

const tx = (
  transactionId: string,
  playerId: string,
  effectiveDate: string,
  sourceOrder: number,
  before: ReverseMembershipTransaction['before'],
  after: ReverseMembershipTransaction['after'],
): ReverseMembershipTransaction => ({
  transactionId,
  playerId,
  effectiveDate,
  sourceOrder,
  before,
  after,
  sourceId: 'dated-transactions',
});

describe('reverse membership reconstruction from a post-cutoff anchor', () => {
  it('reverses a reflected post-cutoff signing back to no membership', () => {
    const result = reverseMembershipFromAnchor(
      [membership('player-1', 'club-b')],
      [
        tx('sign-b', 'player-1', '2026-08-07', 1, null, {
          clubId: 'club-b',
          status: 'active',
        }),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T09:00:00Z',
    );

    expect(result.memberships).toEqual([]);
    expect(result.reversedTransactionIds).toEqual(['sign-b']);
    expect(result.unresolved).toEqual([]);
  });

  it('reverses a reflected release by restoring the prior membership', () => {
    const result = reverseMembershipFromAnchor(
      [],
      [
        tx(
          'release-a',
          'player-1',
          '2026-08-07',
          1,
          { clubId: 'club-a', status: 'active' },
          null,
        ),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T09:00:00Z',
    );

    expect(result.memberships).toEqual([
      expect.objectContaining({
        playerId: 'player-1',
        clubId: 'club-a',
        status: 'active',
        sourceIds: ['dated-transactions'],
      }),
    ]);
    expect(result.unresolved).toEqual([]);
  });

  it('reverses a waiver then claim chain in descending transaction order', () => {
    const result = reverseMembershipFromAnchor(
      [membership('player-1', 'club-b')],
      [
        tx(
          'waive-a',
          'player-1',
          '2026-08-06',
          1,
          { clubId: 'club-a', status: 'active' },
          null,
        ),
        tx('claim-b', 'player-1', '2026-08-07', 1, null, {
          clubId: 'club-b',
          status: 'active',
        }),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T09:00:00Z',
    );

    expect(result.memberships).toEqual([
      expect.objectContaining({
        playerId: 'player-1',
        clubId: 'club-a',
        status: 'active',
      }),
    ]);
    expect(result.reversedTransactionIds).toEqual(['claim-b', 'waive-a']);
  });

  it('reverses a reflected reserve move without changing clubs', () => {
    const result = reverseMembershipFromAnchor(
      [membership('player-1', 'club-a', 'reserve')],
      [
        tx(
          'ir-a',
          'player-1',
          '2026-08-09',
          1,
          { clubId: 'club-a', status: 'active' },
          { clubId: 'club-a', status: 'reserve' },
        ),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T09:00:00Z',
    );

    expect(result.memberships[0]).toMatchObject({
      playerId: 'player-1',
      clubId: 'club-a',
      status: 'active',
    });
  });

  it('records a transaction as not reflected when the anchor still matches its before-state', () => {
    const result = reverseMembershipFromAnchor(
      [membership('player-1', 'club-a')],
      [
        tx(
          'reserve-a',
          'player-1',
          '2026-08-14',
          1,
          { clubId: 'club-a', status: 'active' },
          { clubId: 'club-a', status: 'reserve' },
        ),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T15:42:10Z',
    );

    expect(result.memberships).toEqual([membership('player-1', 'club-a')]);
    expect(result.reversedTransactionIds).toEqual([]);
    expect(result.notReflectedTransactionIds).toEqual(['reserve-a']);
    expect(result.unresolved).toEqual([]);
  });

  it('classifies a fully stale multi-step transaction suffix as not reflected', () => {
    const result = reverseMembershipFromAnchor(
      [membership('player-1', 'club-a')],
      [
        tx(
          'waive-a',
          'player-1',
          '2026-08-09',
          1,
          { clubId: 'club-a', status: 'active' },
          null,
        ),
        tx('revert-a', 'player-1', '2026-08-10', 1, null, {
          clubId: 'club-a',
          status: 'reserve',
        }),
        tx(
          'release-a',
          'player-1',
          '2026-08-12',
          1,
          { clubId: 'club-a', status: 'reserve' },
          null,
        ),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T15:42:10Z',
    );

    expect(result.memberships).toEqual([membership('player-1', 'club-a')]);
    expect(result.reversedTransactionIds).toEqual([]);
    expect(result.notReflectedTransactionIds).toEqual([
      'release-a',
      'revert-a',
      'waive-a',
    ]);
    expect(result.unresolved).toEqual([]);
  });
  it('fails closed when the anchor does not prove the transaction after-state', () => {
    const result = reverseMembershipFromAnchor(
      [membership('player-1', 'club-a')],
      [
        tx('sign-b', 'player-1', '2026-08-07', 1, null, {
          clubId: 'club-b',
          status: 'active',
        }),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T09:00:00Z',
    );

    expect(result.memberships).toEqual([membership('player-1', 'club-a')]);
    expect(result.reversedTransactionIds).toEqual([]);
    expect(result.unresolved).toEqual([
      expect.objectContaining({
        transactionId: 'sign-b',
        reason: 'anchor_state_does_not_match_transaction_after_state',
      }),
    ]);
  });

  it('ignores transactions at or before the cutoff and after the anchor', () => {
    const result = reverseMembershipFromAnchor(
      [membership('player-1', 'club-b')],
      [
        tx(
          'pre-cutoff',
          'player-1',
          '2026-08-05',
          1,
          { clubId: 'club-a', status: 'active' },
          { clubId: 'club-b', status: 'active' },
        ),
        tx(
          'after-anchor',
          'player-1',
          '2026-08-16',
          1,
          { clubId: 'club-b', status: 'active' },
          null,
        ),
      ],
      '2026-08-05T23:59:59-04:00',
      '2026-08-15T09:00:00Z',
    );

    expect(result.memberships).toEqual([membership('player-1', 'club-b')]);
    expect([...result.ignoredTransactionIds].sort()).toEqual([
      'after-anchor',
      'pre-cutoff',
    ]);
  });

  it('is deterministic regardless of anchor and transaction insertion order', () => {
    const anchor = [
      membership('player-b', 'club-b'),
      membership('player-a', 'club-c'),
    ];
    const transactions = [
      tx('sign-c', 'player-a', '2026-08-07', 2, null, {
        clubId: 'club-c',
        status: 'active',
      }),
      tx(
        'release-a',
        'player-a',
        '2026-08-06',
        1,
        { clubId: 'club-a', status: 'active' },
        null,
      ),
    ];

    expect(
      reverseMembershipFromAnchor(
        anchor,
        transactions,
        '2026-08-05T23:59:59-04:00',
        '2026-08-15T09:00:00Z',
      ),
    ).toEqual(
      reverseMembershipFromAnchor(
        [...anchor].reverse(),
        [...transactions].reverse(),
        '2026-08-05T23:59:59-04:00',
        '2026-08-15T09:00:00Z',
      ),
    );
  });
});
