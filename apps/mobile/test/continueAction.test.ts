import { describe, expect, it } from 'vitest';
import type { PackageFProgressionBoundary } from '@sport-sim/sim-core';
import { describeContinue } from '../src/navigation/continueAction';

const boundary = (
  over: Partial<PackageFProgressionBoundary> = {},
): PackageFProgressionBoundary => ({
  kind: 'calendar',
  targetDate: '2027-03-17',
  maxAdvanceDays: 30,
  blockingIds: [],
  ...over,
});

describe('describeContinue', () => {
  it('offers Continue with the next stop spelled out when time can move', () => {
    const action = describeContinue(
      boundary({ kind: 'fixture', targetDate: '2027-09-12' }),
    );
    expect(action.label).toBe('Continue');
    expect(action.unavailableReason).toBeUndefined();
    expect(action.context).toBe('Next stop: game day, Sep 12');
  });

  it('names each kind of stop in plain words', () => {
    expect(describeContinue(boundary({ kind: 'deadline' })).context).toBe(
      'Next stop: a deadline, Mar 17',
    );
    expect(describeContinue(boundary({ kind: 'calendar' })).context).toBe(
      'Next stop: the next checkpoint, Mar 17',
    );
  });

  it('is unavailable, with the reason in words, while a decision is waiting', () => {
    const action = describeContinue(
      boundary({
        kind: 'decision',
        maxAdvanceDays: 0,
        targetDate: '2027-09-10',
      }),
    );
    expect(action.label).toBe('Continue');
    expect(action.unavailableReason).toBe(
      'A decision needs you before time can move.',
    );
    expect(action.context).toBeUndefined();
  });

  it('is unavailable when time cannot advance for any other reason', () => {
    const action = describeContinue(
      boundary({ kind: 'fixture', maxAdvanceDays: 0 }),
    );
    expect(action.unavailableReason).toBe('Time cannot move right now.');
  });

  it('is unavailable with a reason when the next step cannot be read', () => {
    const action = describeContinue(null);
    expect(action.unavailableReason).toBe(
      'The next step is not available yet.',
    );
  });

  it('never invents a date for an unreadable target', () => {
    const action = describeContinue(boundary({ targetDate: 'garbage' }));
    expect(action.context).toBe('Next stop: the next checkpoint, —');
  });
});
