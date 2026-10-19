/**
 * Turns a storage RecoveryReport into the explicit, plain-language notice the player must
 * see. Package F never hides a recovery that changes the state of the save.
 */
import type { RecoveryReport } from '@sport-sim/sim-core';

export interface RecoveryNotice {
  readonly tone: 'warning' | 'danger';
  readonly title: string;
  readonly message: string;
  /** Support detail: the storage reasons and revisions. */
  readonly detail: string;
}

const steps = (n: number): string => (n === 1 ? 'one step' : `${n} steps`);

export function describeRecovery(
  report: RecoveryReport | null,
): RecoveryNotice | null {
  if (report === null) return null;
  const detail = [
    ...report.reasons,
    `previous revision ${report.previousActiveRevision ?? 'unknown'}, restored revision ${report.restoredRevision ?? 'none'}`,
  ].join('; ');

  switch (report.action) {
    case 'FELL_BACK_TO_PREVIOUS_SNAPSHOT': {
      const back =
        report.previousActiveRevision !== null &&
        report.restoredRevision !== null &&
        report.previousActiveRevision > report.restoredRevision
          ? report.previousActiveRevision - report.restoredRevision
          : null;
      return {
        tone: 'warning',
        title: 'Restored an earlier save',
        message: `Your newest save could not be verified, so the game restored the last verified save${back === null ? '' : `, ${steps(back)} earlier`}. Decisions made after that point may need to be made again.`,
        detail,
      };
    }
    case 'REPAIRED_LATEST_FROM_REPLAY':
      return {
        tone: 'warning',
        title: 'Save repaired',
        message:
          'Your newest save did not pass its check, so the game rebuilt it by replaying your career from the start. Your career is intact at the same point.',
        detail,
      };
    case 'NO_VERIFIED_SNAPSHOT':
      return {
        tone: 'danger',
        title: 'No verified save found',
        message:
          'The game could not find a save it could trust, so your career could not be restored.',
        detail,
      };
  }
}
