import type {
  AcquisitionDecisionView,
  PublicContractFact,
  PublicPlayerFact,
} from './acquisitionView';
import type { TransactionRulesV1 } from './economy';
import type { EntityId } from './ids';
import {
  rosterCapacity,
  type RosterDesignation,
  type RosterStatus,
} from './roster';
import type { FootballWorld } from './world';

export type RosterComplianceStatus = {
  readonly count: number;
  readonly limit: number;
  readonly excess: number;
  readonly compliant: boolean;
};

export type RosterCompliance = {
  readonly organizationId: EntityId;
  readonly asOf: string;
  readonly active: RosterComplianceStatus;
  readonly reserve: RosterComplianceStatus;
  readonly practice_squad: RosterComplianceStatus;
  readonly compliant: boolean;
};

const complianceStatus = (
  count: number,
  limit: number,
): RosterComplianceStatus => {
  const excess = Math.max(0, count - limit);
  return { count, limit, excess, compliant: excess === 0 };
};

export const rosterComplianceAt = (
  world: Pick<FootballWorld, 'roster'>,
  tx: TransactionRulesV1,
  organizationId: EntityId,
  date: string,
): RosterCompliance => {
  const capacity = rosterCapacity(world.roster, tx, organizationId, date);
  const active = complianceStatus(capacity.active.count, capacity.active.limit);
  const reserve = complianceStatus(
    capacity.reserve.count,
    capacity.reserve.limit,
  );
  const practiceSquad = complianceStatus(
    capacity.practice_squad.count,
    capacity.practice_squad.limit,
  );
  return {
    organizationId,
    asOf: date,
    active,
    reserve,
    practice_squad: practiceSquad,
    compliant: active.compliant && reserve.compliant && practiceSquad.compliant,
  };
};

export type PreseasonFinalReductionProblem =
  | {
      readonly code: 'roster_limit_exceeded';
      readonly organizationId: EntityId;
      readonly status: RosterStatus;
      readonly count: number;
      readonly limit: number;
      readonly excess: number;
    }
  | {
      readonly code: 'unresolved_preseason_designation';
      readonly organizationId: EntityId;
      readonly playerId: EntityId;
      readonly status: RosterStatus;
      readonly designation: RosterDesignation;
    };

const membershipActiveOn = (
  membership: FootballWorld['roster']['memberships'][number],
  date: string,
): boolean =>
  membership.effectiveFrom <= date &&
  (membership.effectiveUntil === null || date <= membership.effectiveUntil);

const problemKey = (problem: PreseasonFinalReductionProblem): string =>
  problem.code === 'roster_limit_exceeded'
    ? `${problem.organizationId}|0|${problem.status}`
    : `${problem.organizationId}|1|${problem.playerId}|${problem.designation}`;

/**
 * Neutral, deterministic final-reduction legality report. It chooses no roster moves; it only
 * identifies state that cannot legally survive the preseason deadline.
 */
export const preseasonFinalReductionProblems = (
  world: Pick<FootballWorld, 'entities' | 'roster'>,
  tx: TransactionRulesV1,
  date: string,
): readonly PreseasonFinalReductionProblem[] => {
  const problems: PreseasonFinalReductionProblem[] = [];
  const organizationIds = world.entities
    .filter((entity) => entity.kind === 'organization')
    .map((entity) => entity.id)
    .sort(byText);

  for (const organizationId of organizationIds) {
    const compliance = rosterComplianceAt(world, tx, organizationId, date);
    for (const status of ['active', 'reserve', 'practice_squad'] as const) {
      const row = compliance[status];
      if (!row.compliant) {
        problems.push({
          code: 'roster_limit_exceeded',
          organizationId,
          status,
          count: row.count,
          limit: row.limit,
          excess: row.excess,
        });
      }
    }
  }

  for (const membership of [...world.roster.memberships]
    .filter((row) => membershipActiveOn(row, date))
    .sort((a, b) => byText(a.id, b.id))) {
    const designation = membership.designation;
    if (designation === undefined) continue;
    const unresolved =
      designation === 'international_exempt' ||
      ((designation === 'pup' || designation === 'nfi') &&
        membership.status === 'active');
    if (!unresolved) continue;
    problems.push({
      code: 'unresolved_preseason_designation',
      organizationId: membership.organizationId,
      playerId: membership.playerId,
      status: membership.status,
      designation,
    });
  }

  return problems.sort((a, b) => byText(problemKey(a), problemKey(b)));
};

export type RosterCutdownCandidate = Pick<
  PublicPlayerFact,
  | 'playerId'
  | 'primaryRole'
  | 'birthDate'
  | 'holderOrganizationId'
  | 'rosterStatus'
>;

export type RosterCutdownDecisionInput = {
  readonly organizationId: EntityId;
  readonly asOf: string;
  readonly rosterAuthority: readonly string[];
  readonly compliance: Readonly<Record<RosterStatus, RosterComplianceStatus>>;
  readonly capBySeason: AcquisitionDecisionView['own']['capBySeason'];
  readonly contracts: readonly PublicContractFact[];
  readonly plans: AcquisitionDecisionView['plans'];
  readonly knowledge: AcquisitionDecisionView['knowledge'];
  readonly candidates: readonly RosterCutdownCandidate[];
};

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Creates the information available to any user/CPU cutdown policy. The input is already an
 * organization-legitimate view, so latent capabilities and rival private state are impossible
 * to consult here. This function ranks nobody; policy belongs above this neutral boundary.
 */
export const buildRosterCutdownDecisionInput = (
  view: AcquisitionDecisionView,
): RosterCutdownDecisionInput => {
  const one = (status: RosterStatus): RosterComplianceStatus => {
    const capacity = view.own.capacity[status];
    return complianceStatus(capacity.count, capacity.limit);
  };
  return {
    organizationId: view.organizationId,
    asOf: view.asOf,
    rosterAuthority: view.authority.roster,
    compliance: {
      active: one('active'),
      reserve: one('reserve'),
      practice_squad: one('practice_squad'),
    },
    capBySeason: view.own.capBySeason,
    contracts: view.publicContext.contracts.filter(
      (contract) => contract.organizationId === view.organizationId,
    ),
    plans: view.plans,
    knowledge: view.knowledge,
    candidates: view.own.roster
      .filter(
        (player): player is PublicPlayerFact & { rosterStatus: RosterStatus } =>
          player.rosterStatus !== null,
      )
      .map((player) => ({
        playerId: player.playerId,
        primaryRole: player.primaryRole,
        birthDate: player.birthDate,
        holderOrganizationId: player.holderOrganizationId,
        rosterStatus: player.rosterStatus,
      }))
      .sort((a, b) => byText(a.playerId, b.playerId)),
  };
};

export type ReserveDesignationReturnEligibility = {
  readonly gamesCompleted: number;
  readonly canBeginPractice: boolean;
  readonly canActivate: boolean;
};

/** 2026 Reserve/PUP and Reserve/NFI game-count gates; medical clearance remains separate. */
export const reserveDesignationReturnEligibility = (
  world: Pick<FootballWorld, 'football'>,
  organizationId: EntityId,
  _designation: Extract<RosterDesignation, 'pup' | 'nfi'>,
): ReserveDesignationReturnEligibility => {
  const gamesCompleted = world.football.fixtures.filter(
    (fixture) =>
      fixture.status === 'final' &&
      (fixture.homeOrganizationId === organizationId ||
        fixture.awayOrganizationId === organizationId),
  ).length;
  return {
    gamesCompleted,
    canBeginPractice: gamesCompleted >= 2,
    canActivate: gamesCompleted >= 4,
  };
};

export type ReserveDesignationPracticeWindow =
  ReserveDesignationReturnEligibility & {
    readonly practiceDeadline: string | null;
    readonly windowExpired: boolean;
    readonly canActivateWithinWindow: boolean;
  };

const addCalendarDays = (date: string, days: number): string => {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

/**
 * Pure 2026 PUP/NFI practice-window boundary. The start day counts as day one, so the
 * 21-day deadline is 20 calendar days later. Persisting/opening the window remains an
 * authoritative roster transition concern; this helper only defines its deterministic clock.
 */
export const reserveDesignationPracticeWindow = (
  world: Pick<FootballWorld, 'football'>,
  organizationId: EntityId,
  designation: Extract<RosterDesignation, 'pup' | 'nfi'>,
  practiceStartedOn: string | null,
  asOf: string = practiceStartedOn ?? '0000-00-00',
): ReserveDesignationPracticeWindow => {
  const eligibility = reserveDesignationReturnEligibility(
    world,
    organizationId,
    designation,
  );
  const practiceDeadline =
    practiceStartedOn === null || !eligibility.canBeginPractice
      ? null
      : addCalendarDays(practiceStartedOn, 20);
  return {
    ...eligibility,
    practiceDeadline,
    windowExpired: practiceDeadline !== null && asOf > practiceDeadline,
    canActivateWithinWindow:
      eligibility.canActivate &&
      practiceDeadline !== null &&
      asOf <= practiceDeadline,
  };
};

export type ReserveInjuredReturnEligibility = {
  readonly gamesElapsedSincePlacement: number;
  readonly canReturn: boolean;
};

/**
 * 2026 Reserve/Injured minimum-stay boundary. Only completed games involving the
 * player's club after the authoritative reserve placement date count toward return.
 * Designation limits and the practice window remain separate authority concerns.
 */
export const reserveInjuredReturnEligibility = (
  world: Pick<FootballWorld, 'football'>,
  organizationId: EntityId,
  placedOn: string,
): ReserveInjuredReturnEligibility => {
  const gamesElapsedSincePlacement = world.football.fixtures.filter(
    (fixture) =>
      fixture.status === 'final' &&
      fixture.fixtureDate > placedOn &&
      (fixture.homeOrganizationId === organizationId ||
        fixture.awayOrganizationId === organizationId),
  ).length;
  return {
    gamesElapsedSincePlacement,
    canReturn: gamesElapsedSincePlacement >= 4,
  };
};
