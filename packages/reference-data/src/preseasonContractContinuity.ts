export type PreseasonMembershipTransition = {
  readonly before: {
    readonly club: string;
    readonly status: string;
  } | null;
  readonly after: {
    readonly club: string;
    readonly status: string;
  } | null;
};

/**
 * Active/PUP is a preseason roster designation, not a new contract state. We
 * accept continuity only for the narrow, single-event PUP -> active transition.
 * Any NFI, reserve/injured, signing, release, club change, or compound sequence
 * continues to require an explicit historical contract rewind.
 */
export const isContractNeutralActivePupActivation = (
  events: readonly PreseasonMembershipTransition[],
): boolean =>
  events.length === 1 &&
  events[0]!.before?.club === 'source_team' &&
  events[0]!.before?.status === 'pup' &&
  events[0]!.after?.club === 'source_team' &&
  events[0]!.after?.status === 'active';
