import type { CommandPayloadBase } from './audit';
import type { EventSpec, RouteContext, RouteOutcome } from './commandRouter';
import { bad, isFailure, mintRecordId, spec, type Cmd } from './commandSupport';
import { parseReleaseCommand, terminateAgreement } from './contractLifecycle';
import { MoneyError } from './economy';
import { openWaiver, releaseRequiresWaivers } from './waiverCommands';
import { commitAuthorizedDomainChange } from './transactionCommit';

export const CONTRACT_COMMAND_TYPES = ['CommitReleaseProposal'] as const;
export type ContractCommandType = (typeof CONTRACT_COMMAND_TYPES)[number];

export const RELEASE_TERMS_TYPE = 'release_player_v1';

/**
 * Releases a player. Legacy rules keep their blanket waiver policy; production rules may
 * refine eligibility from public credited-season facts and the declared seasonal window.
 * Waiver-eligible players keep the contract/right with the club until resolution; direct
 * releases terminate the contract immediately. Practice-squad players remain direct-release.
 */
const routeRelease = (ctx: RouteContext, c: Cmd): RouteOutcome => {
  const target = parseReleaseCommand(ctx, c, RELEASE_TERMS_TYPE, 'releases');
  if (isFailure(target)) return target;
  const { world } = ctx;
  const { proposal, by, tx, membership, agreement, today } = target;
  const capPolicy = tx.contracts.capAccounting;
  if (
    target.postJune1Designation &&
    capPolicy?.version !== 'nfl_2026_signing_bonus_v1'
  )
    return bad('post-June-1 designation requires nfl_2026_signing_bonus_v1');
  const leagueSeason = Number(today.slice(0, 4));
  const usesDesignation =
    target.postJune1Designation &&
    capPolicy?.version === 'nfl_2026_signing_bonus_v1' &&
    today <= `${leagueSeason}-06-01`;
  if (usesDesignation) {
    const used = world.contracts.terminations.filter(
      (termination) =>
        termination.organizationId === target.organizationId &&
        termination.capTreatment === 'post_june_1_designated' &&
        termination.terminatedAt.startsWith(`${leagueSeason}-`),
    ).length;
    if (used >= capPolicy.postJune1DesignationLimit)
      return bad(
        'club has already used its two post-June-1 designations this league year',
      );
  }

  let needsWaivers: boolean;
  try {
    needsWaivers = releaseRequiresWaivers(
      world,
      tx,
      target.playerId,
      membership.status,
      today,
    );
  } catch (error) {
    if (error instanceof MoneyError) return bad(error.message);
    throw error;
  }
  if (needsWaivers) {
    if (usesDesignation)
      return bad('post-June-1 designation applies only to a direct release');
    return openWaiver(ctx, target, RELEASE_TERMS_TYPE);
  }

  const minted = mintRecordId(world);
  let result;
  try {
    result = terminateAgreement({
      world,
      agreement,
      date: today,
      reason: 'release',
      tx,
      endMembershipId: membership.id,
      terminationId: minted.id,
      ...(usesDesignation ? { postJune1Designation: true } : {}),
    });
  } catch (error) {
    if (error instanceof MoneyError) return bad(error.message);
    throw error;
  }
  const termination = result.termination;
  const events: EventSpec[] = [
    spec('ContractTerminated', {
      terminationId: termination.id,
      agreementId: agreement.id,
      organizationId: target.organizationId,
      playerId: target.playerId,
      reason: 'release',
      terminatedAt: today,
      deadCapBySeason: termination.deadCapBySeason.map((x) => ({ ...x })),
      guaranteedCashDue: termination.guaranteedCashDue,
      proposalId: proposal.id,
      proposalRevision: proposal.revision,
    }),
    spec('PlayerReleased', {
      organizationId: target.organizationId,
      playerId: target.playerId,
      endedMembershipId: membership.id,
      endedRightsId: result.endedRightsId,
      terminationId: termination.id,
    }),
  ];
  return commitAuthorizedDomainChange(ctx, {
    nextWorld: {
      ...world,
      contracts: result.contracts,
      roster: result.roster,
      nextIds: { ...world.nextIds, record: minted.next },
    },
    domainEvents: events,
    requests: [
      {
        organizationId: target.organizationId,
        actorPersonId: by,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
        expectedCategory: 'roster',
        executedTerms: {
          termsType: RELEASE_TERMS_TYPE,
          terms: {
            playerId: target.playerId,
            ...(target.postJune1Designation
              ? { postJune1Designation: true }
              : {}),
          },
        },
        beliefIds: c.beliefIds as string[],
        evidenceClaimIds: c.evidenceClaimIds as string[],
        rationale: c.rationale as string,
        protectedChange: {
          subject: { playerId: target.playerId },
          change: { kind: 'release' },
        },
      },
    ],
  });
};

export const routeContractCommand = (
  ctx: RouteContext,
  command: CommandPayloadBase & { readonly type: ContractCommandType },
): RouteOutcome => {
  const c = command as Cmd;
  switch (command.type) {
    case 'CommitReleaseProposal':
      return routeRelease(ctx, c);
    default: {
      const unreachable: never = command.type;
      void bad;
      throw new Error(`unroutable contract command: ${String(unreachable)}`);
    }
  }
};
