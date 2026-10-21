import { describe, expect, it } from 'vitest';
import {
  MoneyError,
  adjustedSalaryCap,
  entityId,
  moneyAmount,
  recordId,
  type ContractsState,
  type OrganizationCapAdjustment,
} from '../src/index';

const ORG = entityId('org-cap-test');
const OTHER = entityId('org-cap-other');

const adjustment = (
  id: string,
  direction: 'credit' | 'debit',
  amount: number,
  organizationId = ORG,
  season = 2026,
): OrganizationCapAdjustment => ({
  id: recordId(id),
  organizationId,
  season,
  direction,
  amount: moneyAmount(amount),
  reason: 'synthetic cap adjustment',
  sourceRecordId: recordId(`source-${id}`),
});

const state = (
  capAdjustments?: readonly OrganizationCapAdjustment[],
): ContractsState => ({
  agreements: [],
  terminations: [],
  ...(capAdjustments === undefined ? {} : { capAdjustments }),
});

describe('organization adjusted salary cap', () => {
  it('applies sourced credits minus debits by club and season, independent of insertion order', () => {
    const relevant = [
      adjustment('adj-credit', 'credit', 1_250_000),
      adjustment('adj-debit', 'debit', 250_000),
      adjustment('adj-other-org', 'credit', 9_000_000, OTHER),
      adjustment('adj-other-season', 'debit', 9_000_000, ORG, 2027),
    ];
    const base = moneyAmount(301_200_000);
    expect(adjustedSalaryCap(base, state(relevant), ORG, 2026)).toBe(
      302_200_000,
    );
    expect(
      adjustedSalaryCap(base, state([...relevant].reverse()), ORG, 2026),
    ).toBe(302_200_000);
    expect(adjustedSalaryCap(base, state(), ORG, 2026)).toBe(base);
  });

  it('fails closed instead of storing an unsafe or negative adjusted cap', () => {
    expect(() =>
      adjustedSalaryCap(
        moneyAmount(100),
        state([adjustment('adj-too-large-debit', 'debit', 101)]),
        ORG,
        2026,
      ),
    ).toThrow(MoneyError);
    expect(() =>
      adjustedSalaryCap(
        moneyAmount(Number.MAX_SAFE_INTEGER),
        state([adjustment('adj-overflow-credit', 'credit', 1)]),
        ORG,
        2026,
      ),
    ).toThrow(MoneyError);
  });
});
