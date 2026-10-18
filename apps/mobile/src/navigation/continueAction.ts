/**
 * What the pinned Continue action says and whether it is available, derived from the
 * read-only progression boundary. Pure presentation: it never advances anything.
 */
import type { PackageFProgressionBoundary } from '@sport-sim/sim-core';
import { formatSimDate } from '../design/formatters';

export interface ContinueActionModel {
  readonly label: 'Continue';
  /** One short line shown above the button when Continue is available. */
  readonly context?: string;
  /** Present when Continue cannot be used; the plain-language reason. */
  readonly unavailableReason?: string;
}

const STOP_NAME = {
  decision: 'a decision',
  fixture: 'game day',
  deadline: 'a deadline',
  calendar: 'the next checkpoint',
} as const;

export function describeContinue(
  boundary: PackageFProgressionBoundary | null,
): ContinueActionModel {
  if (boundary === null)
    return {
      label: 'Continue',
      unavailableReason: 'The next step is not available yet.',
    };
  if (boundary.maxAdvanceDays < 1)
    return {
      label: 'Continue',
      unavailableReason:
        boundary.kind === 'decision'
          ? 'A decision needs you before time can move.'
          : 'Time cannot move right now.',
    };
  return {
    label: 'Continue',
    context: `Next stop: ${STOP_NAME[boundary.kind]}, ${formatSimDate(boundary.targetDate, 'short')}`,
  };
}
