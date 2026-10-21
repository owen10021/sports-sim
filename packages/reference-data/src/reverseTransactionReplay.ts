import type { ReferenceMembershipStatus } from './types';
import type { HistoricalMembership } from './transactionReplay';

export type ReverseMembershipEndpoint = {
  readonly clubId: string;
  readonly status: ReferenceMembershipStatus;
};

export type ReverseMembershipTransaction = {
  readonly transactionId: string;
  readonly playerId: string;
  readonly effectiveDate: string;
  /** Explicit order within the source date. Larger values happened later. */
  readonly sourceOrder: number;
  readonly before: ReverseMembershipEndpoint | null;
  readonly after: ReverseMembershipEndpoint | null;
  readonly sourceId: string;
};

export type ReverseMembershipUnresolved = {
  readonly transactionId: string;
  readonly playerId: string;
  readonly reason: 'anchor_state_does_not_match_transaction_after_state';
  readonly observed: ReverseMembershipEndpoint | null;
  readonly expectedAfter: ReverseMembershipEndpoint | null;
};

export type ReverseMembershipState = {
  readonly asOf: string;
  readonly anchorAsOf: string;
  readonly memberships: readonly HistoricalMembership[];
  readonly reversedTransactionIds: readonly string[];
  readonly notReflectedTransactionIds: readonly string[];
  readonly ignoredTransactionIds: readonly string[];
  readonly unresolved: readonly ReverseMembershipUnresolved[];
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const requireDate = (value: string, label: string): string => {
  if (!DATE.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`))) {
    throw new TypeError(`${label} must be YYYY-MM-DD`);
  }
  return value;
};

const endpointOf = (
  membership: HistoricalMembership | undefined,
): ReverseMembershipEndpoint | null =>
  membership === undefined
    ? null
    : { clubId: membership.clubId, status: membership.status };

const endpointsEqual = (
  a: ReverseMembershipEndpoint | null,
  b: ReverseMembershipEndpoint | null,
): boolean =>
  a === null || b === null
    ? a === b
    : a.clubId === b.clubId && a.status === b.status;

const sourceIdsWith = (
  existing: readonly string[],
  sourceId: string,
): readonly string[] => [...new Set([...existing, sourceId])].sort(compareText);

/**
 * Reconstructs an earlier historical membership state from a later anchor.
 * A transaction is reversed only when the current reconstructed state exactly
 * matches that transaction's published after-state. Mismatches remain explicit
 * unresolved evidence instead of being guessed through.
 */
export const reverseMembershipFromAnchor = (
  anchor: readonly HistoricalMembership[],
  transactions: readonly ReverseMembershipTransaction[],
  cutoff: string,
  anchorAsOf: string,
): ReverseMembershipState => {
  if (!Number.isFinite(Date.parse(cutoff))) {
    throw new TypeError('cutoff must be an ISO instant');
  }
  if (!Number.isFinite(Date.parse(anchorAsOf))) {
    throw new TypeError('anchorAsOf must be an ISO instant');
  }
  if (Date.parse(anchorAsOf) <= Date.parse(cutoff)) {
    throw new TypeError('anchorAsOf must be after cutoff');
  }

  const cutoffDate = requireDate(cutoff.slice(0, 10), 'cutoff date');
  const anchorDate = requireDate(anchorAsOf.slice(0, 10), 'anchor date');
  const memberships = new Map<string, HistoricalMembership>();
  for (const row of anchor) {
    if (memberships.has(row.playerId)) {
      throw new TypeError(`duplicate anchor membership for ${row.playerId}`);
    }
    memberships.set(row.playerId, {
      ...row,
      sourceIds: [...new Set(row.sourceIds)].sort(compareText),
    });
  }

  const ordered = transactions
    .map((transaction) => ({
      ...transaction,
      effectiveDate: requireDate(
        transaction.effectiveDate,
        `transaction ${transaction.transactionId} effectiveDate`,
      ),
    }))
    .sort(
      (a, b) =>
        compareText(b.effectiveDate, a.effectiveDate) ||
        b.sourceOrder - a.sourceOrder ||
        compareText(b.transactionId, a.transactionId),
    );

  const seenOrder = new Set<string>();
  for (const transaction of ordered) {
    if (
      !Number.isSafeInteger(transaction.sourceOrder) ||
      transaction.sourceOrder < 0
    ) {
      throw new TypeError(
        `transaction ${transaction.transactionId} sourceOrder must be a non-negative integer`,
      );
    }
    const orderKey = `${transaction.playerId}\u0000${transaction.effectiveDate}\u0000${transaction.sourceOrder}`;
    if (seenOrder.has(orderKey)) {
      throw new TypeError(
        `ambiguous transaction order for ${transaction.playerId} on ${transaction.effectiveDate}`,
      );
    }
    seenOrder.add(orderKey);
  }

  const reversedTransactionIds: string[] = [];
  const notReflectedTransactionIds: string[] = [];
  const ignoredTransactionIds: string[] = [];
  const unresolved: ReverseMembershipUnresolved[] = [];
  const pendingByPlayer = new Map<string, ReverseMembershipTransaction[]>();

  const chainStartsAt = (
    start: ReverseMembershipEndpoint | null,
    transactionsDescending: readonly ReverseMembershipTransaction[],
  ): boolean => {
    let state = start;
    for (const candidate of [...transactionsDescending].reverse()) {
      if (!endpointsEqual(state, candidate.before)) return false;
      state = candidate.after;
    }
    return true;
  };

  const flushPendingAsUnresolved = (
    playerId: string,
    observed: ReverseMembershipEndpoint | null,
  ): void => {
    const pending = pendingByPlayer.get(playerId) ?? [];
    for (const candidate of pending) {
      unresolved.push({
        transactionId: candidate.transactionId,
        playerId: candidate.playerId,
        reason: 'anchor_state_does_not_match_transaction_after_state',
        observed,
        expectedAfter: candidate.after,
      });
    }
    pendingByPlayer.delete(playerId);
  };

  for (const transaction of ordered) {
    if (
      transaction.effectiveDate <= cutoffDate ||
      transaction.effectiveDate > anchorDate
    ) {
      ignoredTransactionIds.push(transaction.transactionId);
      continue;
    }

    const current = memberships.get(transaction.playerId);
    const observed = endpointOf(current);
    const pending = pendingByPlayer.get(transaction.playerId) ?? [];

    if (endpointsEqual(observed, transaction.after)) {
      if (pending.length > 0) {
        if (chainStartsAt(observed, pending)) {
          notReflectedTransactionIds.push(
            ...pending.map((candidate) => candidate.transactionId),
          );
          pendingByPlayer.delete(transaction.playerId);
        } else {
          flushPendingAsUnresolved(transaction.playerId, observed);
        }
      }

      reversedTransactionIds.push(transaction.transactionId);
      if (transaction.before === null) {
        memberships.delete(transaction.playerId);
        continue;
      }

      memberships.set(transaction.playerId, {
        playerId: transaction.playerId,
        clubId: transaction.before.clubId,
        status: transaction.before.status,
        sourceIds: sourceIdsWith(
          current?.sourceIds ?? [],
          transaction.sourceId,
        ),
      });
      continue;
    }

    if (endpointsEqual(observed, transaction.before)) {
      const staleSuffix = [...pending, transaction];
      if (chainStartsAt(observed, staleSuffix)) {
        notReflectedTransactionIds.push(
          ...staleSuffix.map((candidate) => candidate.transactionId),
        );
        pendingByPlayer.delete(transaction.playerId);
      } else {
        flushPendingAsUnresolved(transaction.playerId, observed);
        notReflectedTransactionIds.push(transaction.transactionId);
      }
      continue;
    }

    pendingByPlayer.set(transaction.playerId, [...pending, transaction]);
  }

  for (const [playerId] of pendingByPlayer) {
    flushPendingAsUnresolved(playerId, endpointOf(memberships.get(playerId)));
  }

  return {
    asOf: cutoff,
    anchorAsOf,
    memberships: [...memberships.values()].sort((a, b) =>
      compareText(a.playerId, b.playerId),
    ),
    reversedTransactionIds,
    notReflectedTransactionIds: notReflectedTransactionIds.sort(compareText),
    ignoredTransactionIds: ignoredTransactionIds.sort(compareText),
    unresolved: unresolved.sort(
      (a, b) =>
        compareText(a.transactionId, b.transactionId) ||
        compareText(a.playerId, b.playerId),
    ),
  };
};
