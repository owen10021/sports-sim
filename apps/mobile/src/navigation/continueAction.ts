/**
 * What the pinned Continue action says and whether it is available, derived from the
 * read-only progression boundary. Pure presentation: it never advances anything.
 */
import type { PackageFProgressionBoundary } from '@sport-sim/sim-core';
import { formatSimDate } from '../design/formatters';

export interface ContinueActionModel {
  readonly label: 'Continue';
  /** One short line shown beside the button when Continue is available. */
  readonly context?: string;
  /** Present when Continue cannot be used; the plain-language reason. */
  readonly unavailableReason?: string;
}

const nextContext = (boundary: PackageFProgressionBoundary): string => {
  const date = formatSimDate(boundary.targetDate, 'short');
  if (date === '—') return 'Next date unavailable';
  if (boundary.kind === 'fixture') return `Game day · ${date}`;
  if (boundary.kind === 'deadline') return `Deadline · ${date}`;
  if (boundary.kind === 'decision') return `Decision · ${date}`;
  return `Advance to ${date}`;
};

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
    context: nextContext(boundary),
  };
}
