import type { CanonicalValue, CommandPayloadBase } from './audit';
import type { EventSpec, RouteContext, RouteOutcome } from './commandRouter';
import {
  bad,
  dayBefore,
  isFailure,
  isPlainObject,
  mintRecordId,
  parseActingPerson,
  spec,
  type Cmd,
  type Failure,
} from './commandSupport';
import { latestProposal } from './decisions';
import {
  MissingTransactionRulesError,
  UnknownTransactionSeasonError,
  requireTransactionRules,
  rosterDesignationPolicyForDate,
} from './economy';
import { entityId, isValidId, type EntityId } from './ids';
import {
  currentRosterMembership,
  holdsContractRight,
  rosterCapacity,
  type RosterDesignation,
  type RosterMembership,
  type RosterStatus,
} from './roster';
import {
  reserveDesignationPracticeWindow,
  reserveDesignationReturnEligibility,
} from './rosterCalendar';
import { commitAuthorizedDomainChange } from './transactionCommit';

export const ROSTER_COMMAND_TYPES = [
  'CommitRosterStatusProposal',
  'CommitRosterDesignationTransitionProposal',
] as const;
export type RosterCommandType = (typeof ROSTER_COMMAND_TYPES)[number];

export const ROSTER_STATUS_TERMS_TYPE = 'roster_status_v1';

/**
 * The only status moves a roster command can make. A player on the active or reserve list
 * is never demoted straight to the practice squad: that goes through release, waivers and a
 * market signing, which is where contracts and rights are created and priced.
 */
export const ROSTER_STATUS_ACTIONS = {
  active_to_reserve: { from: 'active', to: 'reserve' },
  reserve_to_active: { from: 'reserve', to: 'active' },
  practice_squad_to_active: { from: 'practice_squad', to: 'active' },
  practice_squad_to_reserve: { from: 'practice_squad', to: 'reserve' },
} as const satisfies Record<
  string,
  { readonly from: RosterStatus; readonly to: RosterStatus }
>;
export type RosterStatusAction = keyof typeof ROSTER_STATUS_ACTIONS;

export const ROSTER_DESIGNATION_TERMS_TYPE = 'roster_designation_transition_v1';

export const ROSTER_DESIGNATION_ACTIONS = {
  pup_clear_to_active: {
    designation: 'pup',
    fromStatus: 'active',
    toStatus: 'active',
    toDesignation: undefined,
    requiresFinalReduction: false,
  },
  nfi_clear_to_active: {
    designation: 'nfi',
    fromStatus: 'active',
    toStatus: 'active',
    toDesignation: undefined,
    requiresFinalReduction: false,
  },
  pup_to_reserve: {
    designation: 'pup',
    fromStatus: 'active',
    toStatus: 'reserve',
    toDesignation: 'pup',
    requiresFinalReduction: true,
  },
  nfi_to_reserve: {
    designation: 'nfi',
    fromStatus: 'active',
    toStatus: 'reserve',
    toDesignation: 'nfi',
    requiresFinalReduction: true,
  },
  international_exempt_clear: {
    designation: 'international_exempt',
    fromStatus: 'active',
    toStatus: 'active',
    toDesignation: undefined,
    requiresFinalReduction: true,
  },
  pup_reserve_to_active: {
    designation: 'pup',
    fromStatus: 'reserve',
    toStatus: 'active',
    toDesignation: undefined,
    requiresFinalReduction: false,
  },
  nfi_reserve_to_active: {
    designation: 'nfi',
    fromStatus: 'reserve',
    toStatus: 'active',
    toDesignation: undefined,
    requiresFinalReduction: false,
  },
  pup_reserve_begin_practice: {
    designation: 'pup',
    fromStatus: 'reserve',
    toStatus: 'reserve',
    toDesignation: 'pup',
    requiresFinalReduction: false,
  },
  nfi_reserve_begin_practice: {
    designation: 'nfi',
    fromStatus: 'reserve',
    toStatus: 'reserve',
    toDesignation: 'nfi',
    requiresFinalReduction: false,
  },
} as const satisfies Record<
  string,
  {
    readonly designation: RosterDesignation;
    readonly fromStatus: RosterStatus;
    readonly toStatus: RosterStatus;
    readonly toDesignation: RosterDesignation | undefined;
    readonly requiresFinalReduction: boolean;
  }
>;
export type RosterDesignationAction = keyof typeof ROSTER_DESIGNATION_ACTIONS;

const isAction = (v: unknown): v is RosterStatusAction =>
  typeof v === 'string' &&
  Object.prototype.hasOwnProperty.call(ROSTER_STATUS_ACTIONS, v);

type StatusTerms = {
  readonly playerId: EntityId;
  readonly action: RosterStatusAction;
};

const parseTerms = (
  ctx: RouteContext,
  terms: CanonicalValue,
): StatusTerms | Failure => {
  if (!isPlainObject(terms)) return bad('terms must be an object');
  const keys = Object.keys(terms).sort();
  if (keys.join(',') !== 'action,playerId')
    return bad('roster_status_v1 terms must be exactly { playerId, action }');
  if (!isAction(terms.action))
    return bad(
      `action must be one of ${Object.keys(ROSTER_STATUS_ACTIONS).join(', ')}`,
    );
  if (
    !isValidId(terms.playerId) ||
    !ctx.world.roster.players.some((p) => p.personId === terms.playerId)
  )
    return bad('playerId must name a player');
  return { playerId: entityId(terms.playerId), action: terms.action };
};

const isDesignationAction = (v: unknown): v is RosterDesignationAction =>
  typeof v === 'string' &&
  Object.prototype.hasOwnProperty.call(ROSTER_DESIGNATION_ACTIONS, v);

type DesignationTerms = {
  readonly playerId: EntityId;
  readonly action: RosterDesignationAction;
};

const parseDesignationTerms = (
  ctx: RouteContext,
  terms: CanonicalValue,
): DesignationTerms | Failure => {
  if (!isPlainObject(terms)) return bad('terms must be an object');
  const keys = Object.keys(terms).sort();
  if (keys.join(',') !== 'action,playerId')
    return bad(
      'roster_designation_transition_v1 terms must be exactly { playerId, action }',
    );
  if (!isDesignationAction(terms.action))
    return bad(
      `action must be one of ${Object.keys(ROSTER_DESIGNATION_ACTIONS).join(', ')}`,
    );
  if (
    !isValidId(terms.playerId) ||
    !ctx.world.roster.players.some((p) => p.personId === terms.playerId)
  )
    return bad('playerId must name a player');
  return { playerId: entityId(terms.playerId), action: terms.action };
};

const routeCommitStatus = (ctx: RouteContext, c: Cmd): RouteOutcome => {
  const { world } = ctx;
  const by = parseActingPerson(ctx, c);
  if (isFailure(by)) return by;
  if (!isValidId(c.proposalId)) return bad('proposalId must be a valid id');
  const proposal = latestProposal(world.decisions, c.proposalId);
  if (proposal === undefined) return bad('proposalId does not name a proposal');
  if (typeof c.expectedRevision !== 'number')
    return bad('expectedRevision must be the proposal revision');
  if (c.expectedRevision !== proposal.revision)
    return bad(
      `proposal revision is stale: expected ${c.expectedRevision}, latest is ${proposal.revision}`,
    );
  if (proposal.termsType !== ROSTER_STATUS_TERMS_TYPE)
    return bad(
      `only ${ROSTER_STATUS_TERMS_TYPE} proposals commit as roster status changes`,
    );
  if (proposal.category !== 'roster')
    return bad('roster status changes commit under the roster category');
  if (!Array.isArray(c.beliefIds) || !Array.isArray(c.evidenceClaimIds))
    return bad('beliefIds and evidenceClaimIds must be arrays');
  if (!isPlainObject(c.rationale)) return bad('rationale must be an object');
  if (proposal.state !== 'authorized')
    return bad(
      `proposal is ${proposal.state}; only an authorized proposal commits`,
    );

  const terms = parseTerms(ctx, proposal.terms);
  if (isFailure(terms)) return terms;
  const { from, to } = ROSTER_STATUS_ACTIONS[terms.action];
  const organizationId = proposal.organizationId;
  const today = world.simDate;

  const membership = currentRosterMembership(
    world.roster,
    terms.playerId,
    today,
  );
  if (membership === undefined || membership.organizationId !== organizationId)
    return bad(`${terms.playerId} is not on the roster of ${organizationId}`);
  if (membership.status !== from)
    return bad(
      `${terms.playerId} has status ${membership.status}, not ${from}`,
    );
  if (membership.designation !== undefined)
    return bad(
      `${terms.playerId} has ${membership.designation.toUpperCase()} designation; generic roster status changes require a list transition`,
    );
  if (membership.effectiveFrom >= today)
    return bad(
      `${terms.playerId} membership began today; its status can change from tomorrow`,
    );
  if (!holdsContractRight(world.roster, terms.playerId, organizationId, today))
    return bad(
      `${organizationId} holds no contract right to ${terms.playerId}`,
    );

  let room: number;
  try {
    const tx = requireTransactionRules(ctx.ruleset);
    const capacity = rosterCapacity(world.roster, tx, organizationId, today);
    room = capacity[to].room;
    if (room < 1)
      return bad(
        `${to} capacity is full (${capacity[to].count}/${capacity[to].limit})`,
      );
  } catch (e) {
    if (
      e instanceof MissingTransactionRulesError ||
      e instanceof UnknownTransactionSeasonError
    )
      return bad(e.message);
    throw e;
  }

  const minted = mintRecordId(world);
  const next: RosterMembership = {
    id: minted.id,
    playerId: terms.playerId,
    organizationId,
    status: to,
    effectiveFrom: today,
    effectiveUntil: null,
    sourceRecordId: proposal.id,
  };
  const memberships = [
    ...world.roster.memberships.map((m) =>
      m.id === membership.id ? { ...m, effectiveUntil: dayBefore(today) } : m,
    ),
    next,
  ].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const events: EventSpec[] = [
    spec('RosterStatusChanged', {
      organizationId,
      playerId: terms.playerId,
      action: terms.action,
      from,
      to,
      supersededMembershipId: membership.id,
      membershipId: next.id,
      proposalId: proposal.id,
      proposalRevision: proposal.revision,
    }),
  ];
  return commitAuthorizedDomainChange(ctx, {
    nextWorld: {
      ...world,
      roster: { ...world.roster, memberships },
      nextIds: { ...world.nextIds, record: minted.next },
    },
    domainEvents: events,
    requests: [
      {
        organizationId,
        actorPersonId: by,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
        expectedCategory: 'roster',
        executedTerms: {
          termsType: ROSTER_STATUS_TERMS_TYPE,
          terms: { playerId: terms.playerId, action: terms.action },
        },
        beliefIds: c.beliefIds as string[],
        evidenceClaimIds: c.evidenceClaimIds as string[],
        rationale: c.rationale,
        protectedChange: {
          subject: { playerId: terms.playerId },
          change: { kind: 'roster_status', action: terms.action },
        },
      },
    ],
  });
};

const routeCommitDesignationTransition = (
  ctx: RouteContext,
  c: Cmd,
): RouteOutcome => {
  const { world } = ctx;
  const by = parseActingPerson(ctx, c);
  if (isFailure(by)) return by;
  if (!isValidId(c.proposalId)) return bad('proposalId must be a valid id');
  const proposal = latestProposal(world.decisions, c.proposalId);
  if (proposal === undefined) return bad('proposalId does not name a proposal');
  if (typeof c.expectedRevision !== 'number')
    return bad('expectedRevision must be the proposal revision');
  if (c.expectedRevision !== proposal.revision)
    return bad(
      `proposal revision is stale: expected ${c.expectedRevision}, latest is ${proposal.revision}`,
    );
  if (proposal.termsType !== ROSTER_DESIGNATION_TERMS_TYPE)
    return bad(
      `only ${ROSTER_DESIGNATION_TERMS_TYPE} proposals commit as roster designation transitions`,
    );
  if (proposal.category !== 'roster')
    return bad(
      'roster designation transitions commit under the roster category',
    );
  if (!Array.isArray(c.beliefIds) || !Array.isArray(c.evidenceClaimIds))
    return bad('beliefIds and evidenceClaimIds must be arrays');
  if (!isPlainObject(c.rationale)) return bad('rationale must be an object');
  if (proposal.state !== 'authorized')
    return bad(
      `proposal is ${proposal.state}; only an authorized proposal commits`,
    );

  const terms = parseDesignationTerms(ctx, proposal.terms);
  if (isFailure(terms)) return terms;
  const transition = ROSTER_DESIGNATION_ACTIONS[terms.action];
  const organizationId = proposal.organizationId;
  const today = world.simDate;

  let tx;
  try {
    tx = requireTransactionRules(ctx.ruleset);
  } catch (e) {
    if (
      e instanceof MissingTransactionRulesError ||
      e instanceof UnknownTransactionSeasonError
    )
      return bad(e.message);
    throw e;
  }
  let policy;
  try {
    policy = rosterDesignationPolicyForDate(tx, today);
  } catch (e) {
    if (e instanceof UnknownTransactionSeasonError) return bad(e.message);
    throw e;
  }
  if (policy === undefined)
    return bad(
      `no roster designation transition policy is defined for ${today}`,
    );

  const membership = currentRosterMembership(
    world.roster,
    terms.playerId,
    today,
  );
  if (membership === undefined || membership.organizationId !== organizationId)
    return bad(`${terms.playerId} is not on the roster of ${organizationId}`);
  if (membership.effectiveFrom >= today)
    return bad(
      `${terms.playerId} membership began today; its list state can change from tomorrow`,
    );
  if (membership.status !== transition.fromStatus)
    return bad(
      `${terms.playerId} has status ${membership.status}; this transition requires ${transition.fromStatus} status`,
    );
  if (membership.designation !== transition.designation)
    return bad(
      `${terms.playerId} has ${membership.designation ?? 'no'} designation, not ${transition.designation}`,
    );
  if (transition.requiresFinalReduction && today < policy.finalReductionDate)
    return bad(
      `${terms.action} is not legal before final reduction on ${policy.finalReductionDate}`,
    );
  if (
    transition.fromStatus === 'reserve' &&
    (transition.designation === 'pup' || transition.designation === 'nfi')
  ) {
    const eligibility = reserveDesignationReturnEligibility(
      world,
      organizationId,
      transition.designation,
    );
    const beginningPractice = terms.action.endsWith('_begin_practice');
    const sourceProposal = latestProposal(
      world.decisions,
      membership.sourceRecordId,
    );
    const practiceAction = `${transition.designation}_reserve_begin_practice`;
    const practiceAlreadyOpened =
      sourceProposal?.termsType === ROSTER_DESIGNATION_TERMS_TYPE &&
      isPlainObject(sourceProposal.terms) &&
      sourceProposal.terms.action === practiceAction;
    if (beginningPractice && !eligibility.canBeginPractice)
      return bad(
        `${terms.action} requires two completed club games; only ${eligibility.gamesCompleted} are final`,
      );
    if (beginningPractice && practiceAlreadyOpened)
      return bad(
        `${transition.designation.toUpperCase()} practice window is already open`,
      );
    if (!beginningPractice && !eligibility.canActivate)
      return bad(
        `${terms.action} requires four completed club games; only ${eligibility.gamesCompleted} are final`,
      );
    if (!beginningPractice && !practiceAlreadyOpened)
      return bad(
        `${terms.action} requires an opened ${transition.designation.toUpperCase()} practice window`,
      );
    if (!beginningPractice) {
      const window = reserveDesignationPracticeWindow(
        world,
        organizationId,
        transition.designation,
        membership.effectiveFrom,
        today,
      );
      if (window.windowExpired)
        return bad(
          `${transition.designation.toUpperCase()} practice window expired after ${window.practiceDeadline}`,
        );
    }
  }
  if (!holdsContractRight(world.roster, terms.playerId, organizationId, today))
    return bad(
      `${organizationId} holds no contract right to ${terms.playerId}`,
    );

  if (transition.toStatus === 'active' && transition.fromStatus !== 'active') {
    const capacity = rosterCapacity(world.roster, tx, organizationId, today);
    if (capacity.active.room < 1)
      return bad(
        `active capacity is full (${capacity.active.count}/${capacity.active.limit})`,
      );
  }

  if (
    transition.toStatus === 'reserve' &&
    transition.fromStatus !== 'reserve'
  ) {
    const capacity = rosterCapacity(world.roster, tx, organizationId, today);
    if (capacity.reserve.room < 1)
      return bad(
        `reserve capacity is full (${capacity.reserve.count}/${capacity.reserve.limit})`,
      );
  }

  const minted = mintRecordId(world);
  const next: RosterMembership = {
    id: minted.id,
    playerId: terms.playerId,
    organizationId,
    status: transition.toStatus,
    ...(transition.toDesignation === undefined
      ? {}
      : { designation: transition.toDesignation }),
    effectiveFrom: today,
    effectiveUntil: null,
    sourceRecordId: proposal.id,
  };
  const memberships = [
    ...world.roster.memberships.map((m) =>
      m.id === membership.id ? { ...m, effectiveUntil: dayBefore(today) } : m,
    ),
    next,
  ].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const events: EventSpec[] = [
    spec('RosterDesignationTransitioned', {
      organizationId,
      playerId: terms.playerId,
      action: terms.action,
      fromStatus: membership.status,
      toStatus: next.status,
      fromDesignation: membership.designation ?? null,
      toDesignation: next.designation ?? null,
      supersededMembershipId: membership.id,
      membershipId: next.id,
      proposalId: proposal.id,
      proposalRevision: proposal.revision,
    }),
  ];

  return commitAuthorizedDomainChange(ctx, {
    nextWorld: {
      ...world,
      roster: { ...world.roster, memberships },
      nextIds: { ...world.nextIds, record: minted.next },
    },
    domainEvents: events,
    requests: [
      {
        organizationId,
        actorPersonId: by,
        proposalId: proposal.id,
        expectedRevision: proposal.revision,
        expectedCategory: 'roster',
        executedTerms: {
          termsType: ROSTER_DESIGNATION_TERMS_TYPE,
          terms: { playerId: terms.playerId, action: terms.action },
        },
        beliefIds: c.beliefIds as string[],
        evidenceClaimIds: c.evidenceClaimIds as string[],
        rationale: c.rationale,
        protectedChange: {
          subject: { playerId: terms.playerId },
          change: { kind: 'roster_designation', action: terms.action },
        },
      },
    ],
  });
};

export const routeRosterCommand = (
  ctx: RouteContext,
  command: CommandPayloadBase & { readonly type: RosterCommandType },
): RouteOutcome => {
  const c = command as Cmd;
  switch (command.type) {
    case 'CommitRosterStatusProposal':
      return routeCommitStatus(ctx, c);
    case 'CommitRosterDesignationTransitionProposal':
      return routeCommitDesignationTransition(ctx, c);
    default: {
      const unreachable: never = command.type;
      throw new Error(`unroutable roster command: ${String(unreachable)}`);
    }
  }
};
