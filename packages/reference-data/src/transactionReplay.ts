import type { ReferenceMembershipStatus } from './types';

export type HistoricalMembership = {
  readonly playerId: string;
  readonly clubId: string;
  readonly status: ReferenceMembershipStatus;
  readonly sourceIds: readonly string[];
};

export type MembershipTransaction = {
  readonly transactionId: string;
  readonly playerId: string;
  /** Date as published by the source. */
  readonly effectiveDate: string;
  /** Explicit order within that source date; never inferred from array insertion order. */
  readonly sourceOrder: number;
  readonly next: {
    readonly clubId: string;
    readonly status: ReferenceMembershipStatus;
  } | null;
  readonly sourceId: string;
};

export type MembershipState = {
  readonly asOf: string;
  readonly memberships: readonly HistoricalMembership[];
  readonly appliedTransactionIds: readonly string[];
  readonly ignoredPostCutoffTransactionIds: readonly string[];
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const requireDate = (value: string, label: string): string => {
  if (!DATE.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`))) {
    throw new TypeError(`${label} must be YYYY-MM-DD`);
  }
  return value;
};

const sourceIdsWith = (
  existing: readonly string[],
  sourceId: string,
): readonly string[] => [...new Set([...existing, sourceId])].sort(compareText);

/**
 * Replays dated public membership transactions to a historical cutoff. Same-day ordering must
 * come from explicit source order. Post-cutoff transactions are retained only as audit evidence.
 */
export const replayMembershipToCutoff = (
  initial: readonly HistoricalMembership[],
  transactions: readonly MembershipTransaction[],
  cutoff: string,
): MembershipState => {
  if (!Number.isFinite(Date.parse(cutoff))) {
    throw new TypeError('cutoff must be an ISO instant');
  }
  const cutoffDate = requireDate(cutoff.slice(0, 10), 'cutoff date');
  const memberships = new Map<string, HistoricalMembership>();
  for (const row of initial) {
    if (memberships.has(row.playerId)) {
      throw new TypeError(`duplicate initial membership for ${row.playerId}`);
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
        compareText(a.effectiveDate, b.effectiveDate) ||
        a.sourceOrder - b.sourceOrder ||
        compareText(a.transactionId, b.transactionId),
    );

  const seenOrder = new Set<string>();
  for (const transaction of ordered) {
    if (transaction.effectiveDate > cutoffDate) continue;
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

  const appliedTransactionIds: string[] = [];
  const ignoredPostCutoffTransactionIds: string[] = [];
  for (const transaction of ordered) {
    if (transaction.effectiveDate > cutoffDate) {
      ignoredPostCutoffTransactionIds.push(transaction.transactionId);
      continue;
    }
    appliedTransactionIds.push(transaction.transactionId);
    if (transaction.next === null) {
      memberships.delete(transaction.playerId);
      continue;
    }
    const current = memberships.get(transaction.playerId);
    memberships.set(transaction.playerId, {
      playerId: transaction.playerId,
      clubId: transaction.next.clubId,
      status: transaction.next.status,
      sourceIds: sourceIdsWith(current?.sourceIds ?? [], transaction.sourceId),
    });
  }

  return {
    asOf: cutoff,
    memberships: [...memberships.values()].sort((a, b) =>
      compareText(a.playerId, b.playerId),
    ),
    appliedTransactionIds,
    ignoredPostCutoffTransactionIds,
  };
};
