import {
  routeDevelopmentCommand,
  type DevelopmentCommandType,
} from './developmentCommands';
import { advanceDevelopmentForDay } from './developmentCalendar';
import { DevelopmentResolutionError } from './developmentResolution';
import { nextBlockingFootballFixture } from './footballCalendar';
import {
  routeFootballCommand,
  type FootballCommandType,
} from './footballCommands';
import {
  routeMedicalCommand,
  type MedicalCommandType,
} from './medicalCommands';
import type { CanonicalValue, CommandPayloadBase } from './audit';
import {
  routeAuthorityCommand,
  type AuthorityCommandType,
} from './authorityCommands';
import type { ActorRef, CommandId } from './ids';
import { routePlanCommand, type PlanCommandType } from './planCommands';
import {
  routeContractCommand,
  type ContractCommandType,
} from './contractCommands';
import { routeRosterCommand, type RosterCommandType } from './rosterCommands';
import { routeWaiverCommand, type WaiverCommandType } from './waiverCommands';
import {
  routeFreeAgencyCommand,
  type FreeAgencyCommandType,
} from './freeAgencyCommands';
import {
  routeDraftBoardCommand,
  type DraftBoardCommandType,
} from './draftBoardCommands';
import { routeDraftCommand, type DraftCommandType } from './draftCommands';
import {
  routeScoutingCommand,
  type ScoutingCommandType,
} from './scoutingCommands';
import { routeTradeCommand, type TradeCommandType } from './tradeCommands';
import {
  routeDecisionCommand,
  type DecisionCommandType,
} from './decisionCommands';
import {
  routeRelationshipCommand,
  type RelationshipCommandType,
} from './relationshipCommands';
import {
  routeInformationCommand,
  type InformationCommandType,
} from './informationCommands';
import type { LeagueRulesetManifest } from './ruleset';
import { DeterministicRng } from './rng';
import { SimDate } from './simDate';
import { preseasonFinalReductionProblems } from './rosterCalendar';
import type { FootballWorld } from './world';
import {
  routeGameSessionCommand,
  type GameSessionCommandType,
} from './gameSessionCommands';

/** One event a command wants recorded. The kernel assigns id, revision, date and hash. */
export interface EventSpec {
  readonly type: string;
  readonly payload: CanonicalValue;
}

/**
 * The pure result of resolving one command. `nextWorld` carries domain changes
 * only: the kernel alone advances `revision` and `nextIds.event`, and commits.
 */
export interface CommandResolution {
  readonly nextWorld: FootballWorld;
  /** Events in deterministic order; all are committed at the same revision. */
  readonly eventSpecs: readonly EventSpec[];
  readonly detail: string;
}

export interface RouteContext {
  readonly world: FootballWorld;
  readonly ruleset: LeagueRulesetManifest;
  readonly actor: ActorRef;
  readonly commandId: CommandId;
  readonly command: CommandPayloadBase;
}

export type RouterRejectionCode =
  | 'INVALID_PAYLOAD'
  | 'UNAUTHORIZED_ACTOR'
  | 'INSUFFICIENT_AUTHORITY'
  | 'PROTECTED_CONSTRAINT';

export type RouteOutcome =
  | {
      readonly ok: true;
      readonly authorizationDetail: string;
      readonly resolution: CommandResolution;
    }
  | {
      readonly ok: false;
      readonly stage: 'validation' | 'authorization';
      readonly code: RouterRejectionCode;
      readonly message: string;
    };

interface AdvanceDaysCommand extends CommandPayloadBase {
  readonly type: 'AdvanceDays';
  readonly days: unknown;
}

/** Every command the kernel can route. Add a member here and the switch below must handle it. */
interface AuthorityRoutedCommand extends CommandPayloadBase {
  readonly type: AuthorityCommandType;
}

interface InformationRoutedCommand extends CommandPayloadBase {
  readonly type: InformationCommandType;
}

interface RelationshipRoutedCommand extends CommandPayloadBase {
  readonly type: RelationshipCommandType;
}

interface DecisionRoutedCommand extends CommandPayloadBase {
  readonly type: DecisionCommandType;
}

interface PlanRoutedCommand extends CommandPayloadBase {
  readonly type: PlanCommandType;
}

interface RosterRoutedCommand extends CommandPayloadBase {
  readonly type: RosterCommandType;
}

interface ContractRoutedCommand extends CommandPayloadBase {
  readonly type: ContractCommandType;
}

interface WaiverRoutedCommand extends CommandPayloadBase {
  readonly type: WaiverCommandType;
}

interface TradeRoutedCommand extends CommandPayloadBase {
  readonly type: TradeCommandType;
}

interface FreeAgencyRoutedCommand extends CommandPayloadBase {
  readonly type: FreeAgencyCommandType;
}

interface ScoutingRoutedCommand extends CommandPayloadBase {
  readonly type: ScoutingCommandType;
}

interface DraftBoardRoutedCommand extends CommandPayloadBase {
  readonly type: DraftBoardCommandType;
}

interface DraftRoutedCommand extends CommandPayloadBase {
  readonly type: DraftCommandType;
}

interface DevelopmentRoutedCommand extends CommandPayloadBase {
  readonly type: DevelopmentCommandType;
}

interface MedicalRoutedCommand extends CommandPayloadBase {
  readonly type: MedicalCommandType;
}

interface FootballRoutedCommand extends CommandPayloadBase {
  readonly type: FootballCommandType;
}

interface GameSessionRoutedCommand extends CommandPayloadBase {
  readonly type: GameSessionCommandType;
}

type RoutableCommand =
  | GameSessionRoutedCommand
  | FootballRoutedCommand
  | MedicalRoutedCommand
  | DevelopmentRoutedCommand
  | AdvanceDaysCommand
  | TradeRoutedCommand
  | FreeAgencyRoutedCommand
  | ScoutingRoutedCommand
  | DraftBoardRoutedCommand
  | DraftRoutedCommand
  | WaiverRoutedCommand
  | AuthorityRoutedCommand
  | InformationRoutedCommand
  | RelationshipRoutedCommand
  | DecisionRoutedCommand
  | PlanRoutedCommand
  | RosterRoutedCommand
  | ContractRoutedCommand;

const ROUTABLE_TYPES: Readonly<Record<RoutableCommand['type'], true>> = {
  CommitGameDayActivationProposal: true,
  CommitGamePlanProposal: true,
  ResolveScheduledGame: true,
  StartGameSession: true,
  AdvanceGameSession: true,
  ResolveGameIntervention: true,
  CreateMedicalEpisode: true,
  ReassessMedicalEpisode: true,
  RecordParticipationPreference: true,
  RecordMedicalRecommendation: true,
  CommitMedicalClearanceProposal: true,
  ResolveDevelopmentCheckpoint: true,
  OpenOpportunityWindow: true,
  CommitOpportunityAllocationProposal: true,
  CommitRoleTransitionProposal: true,
  AdvanceDays: true,
  StartRoleEpisode: true,
  EndRoleEpisode: true,
  GrantAuthority: true,
  RevokeAuthority: true,
  CreateMandate: true,
  RevokeMandate: true,
  CreateProtectedConstraint: true,
  AmendProtectedConstraint: true,
  RecordClaim: true,
  ShareClaim: true,
  FormBelief: true,
  RecordRelationshipEffect: true,
  SubmitProposal: true,
  ReviseProposal: true,
  ApproveProposal: true,
  VetoProposal: true,
  WithdrawProposal: true,
  ExpireProposal: true,
  CommitPlanProposal: true,
  CommitRosterStatusProposal: true,
  CommitRosterDesignationTransitionProposal: true,
  CommitReleaseProposal: true,
  CommitWaivePlayerProposal: true,
  SubmitWaiverClaim: true,
  ResolveWaivers: true,
  SubmitMarketInquiry: true,
  PostTradeOffer: true,
  RequestTradeResponse: true,
  AnswerTradeOffer: true,
  CommitTradeAgreement: true,
  SubmitContractOffer: true,
  WithdrawContractOffer: true,
  ResolveFreeAgencyMarket: true,
  CommitContractSigning: true,
  AskScoutingQuestion: true,
  AssignScoutingEvaluation: true,
  ResolveScoutingAssignment: true,
  CommitDraftBoardProposal: true,
  OpenDraft: true,
  MakeDraftSelection: true,
};

export const isRoutableCommandType = (type: string): boolean =>
  Object.prototype.hasOwnProperty.call(ROUTABLE_TYPES, type);

/** Actors that may advance the calendar. CPU orgs and delegates may not. */
const CALENDAR_AUTHORITY: ReadonlySet<string> = new Set([
  'human_gm',
  'commissioner',
  'system',
  'test_harness',
]);

const routeAdvanceDays = (
  ctx: RouteContext,
  command: AdvanceDaysCommand,
): RouteOutcome => {
  const max = ctx.ruleset.rules.maxAdvanceDaysPerCommand;
  const days = command.days;
  if (
    typeof days !== 'number' ||
    !Number.isSafeInteger(days) ||
    days < 1 ||
    days > max
  ) {
    return {
      ok: false,
      stage: 'validation',
      code: 'INVALID_PAYLOAD',
      message: `days must be an integer in 1..${max}`,
    };
  }
  if (!CALENDAR_AUTHORITY.has(ctx.actor.kind)) {
    return {
      ok: false,
      stage: 'authorization',
      code: 'UNAUTHORIZED_ACTOR',
      message: `${ctx.actor.kind} cannot advance the calendar`,
    };
  }

  const world = ctx.world;
  const targetDate = SimDate.parse(world.simDate).addDays(days).toISO();
  const tx = ctx.ruleset.rules.transactions;
  const currentSeason = tx?.seasonRules.find(
    (season) => season.season === SimDate.parse(world.simDate).year,
  );
  const finalReductionDate =
    currentSeason?.rosterDesignationPolicy?.finalReductionDate;
  if (
    tx !== undefined &&
    finalReductionDate !== undefined &&
    targetDate > finalReductionDate
  ) {
    const checkDate =
      world.simDate > finalReductionDate ? world.simDate : finalReductionDate;
    const problems = preseasonFinalReductionProblems(world, tx, checkDate);
    if (problems.length > 0) {
      const first = problems[0]!;
      const detail =
        first.code === 'roster_limit_exceeded'
          ? `${first.organizationId} ${first.status} ${first.count}/${first.limit}`
          : `${first.organizationId} ${first.playerId} unresolved ${first.status}/${first.designation}`;
      return {
        ok: false,
        stage: 'validation',
        code: 'INVALID_PAYLOAD',
        message: `final roster reduction on ${finalReductionDate} must be resolved before time advances past it: ${detail}`,
      };
    }
  }
  // Time may stop at, but never pass, an unresolved scheduled game. Checked before any RNG
  // is created so a refused advance consumes nothing and legacy worlds are unaffected.
  const blocking = nextBlockingFootballFixture(world, targetDate);
  if (blocking !== null)
    return {
      ok: false,
      stage: 'validation',
      code: 'INVALID_PAYLOAD',
      message: `scheduled game ${blocking.id} on ${blocking.fixtureDate} must be resolved before time advances past it`,
    };
  const rng = DeterministicRng.fromState(world.rng);
  const start = SimDate.parse(world.simDate);
  const dayRolls: { date: string; roll: number }[] = [];
  let advancedWorld = world;
  const developmentEvents: EventSpec[] = [];
  try {
    for (let i = 1; i <= days; i++) {
      const date = start.addDays(i).toISO();
      dayRolls.push({ date, roll: rng.nextU32() });
      const advanced = advanceDevelopmentForDay(
        advancedWorld,
        ctx.ruleset,
        date,
        rng,
      );
      advancedWorld = { ...advanced.world, simDate: date, rng: rng.snapshot() };
      developmentEvents.push(...advanced.eventSpecs);
    }
  } catch (e) {
    if (e instanceof DevelopmentResolutionError)
      return {
        ok: false,
        stage: 'validation',
        code: 'INVALID_PAYLOAD',
        message: e.message,
      };
    throw e;
  }
  const toDate = targetDate;
  return {
    ok: true,
    authorizationDetail: `${ctx.actor.kind} may advance the calendar`,
    resolution: {
      nextWorld: { ...advancedWorld, simDate: toDate, rng: rng.snapshot() },
      eventSpecs: [
        {
          type: 'DaysAdvanced',
          payload: { fromDate: world.simDate, toDate, days, dayRolls },
        },
        ...developmentEvents,
      ],
      detail: `advanced ${days} day(s) to ${toDate}`,
    },
  };
};

/**
 * Static, exhaustive dispatch from a command to its pure resolution:
 * payload validation, command-specific authorization, then resolution.
 * Never mutates the world it is given. The caller must already have checked
 * `isRoutableCommandType`, the envelope, duplicate ids and revision freshness.
 */
export const routeCommand = (ctx: RouteContext): RouteOutcome => {
  const command = ctx.command as RoutableCommand;
  switch (command.type) {
    case 'StartGameSession':
    case 'AdvanceGameSession':
    case 'ResolveGameIntervention':
      return routeGameSessionCommand(ctx, command);
    case 'CommitGameDayActivationProposal':
    case 'CommitGamePlanProposal':
    case 'ResolveScheduledGame':
      return routeFootballCommand(ctx, command);
    case 'CreateMedicalEpisode':
    case 'ReassessMedicalEpisode':
    case 'RecordParticipationPreference':
    case 'RecordMedicalRecommendation':
    case 'CommitMedicalClearanceProposal':
      return routeMedicalCommand(ctx, command);
    case 'ResolveDevelopmentCheckpoint':
    case 'OpenOpportunityWindow':
    case 'CommitOpportunityAllocationProposal':
    case 'CommitRoleTransitionProposal':
      return routeDevelopmentCommand(ctx, command);
    case 'AdvanceDays':
      return routeAdvanceDays(ctx, command);
    case 'StartRoleEpisode':
    case 'EndRoleEpisode':
    case 'GrantAuthority':
    case 'RevokeAuthority':
    case 'CreateMandate':
    case 'RevokeMandate':
    case 'CreateProtectedConstraint':
    case 'AmendProtectedConstraint':
      return routeAuthorityCommand(ctx, command);
    case 'RecordClaim':
    case 'ShareClaim':
    case 'FormBelief':
      return routeInformationCommand(ctx, command);
    case 'RecordRelationshipEffect':
      return routeRelationshipCommand(ctx, command);
    case 'SubmitProposal':
    case 'ReviseProposal':
    case 'ApproveProposal':
    case 'VetoProposal':
    case 'WithdrawProposal':
    case 'ExpireProposal':
      return routeDecisionCommand(ctx, command);
    case 'CommitPlanProposal':
      return routePlanCommand(ctx, command);
    case 'CommitRosterStatusProposal':
    case 'CommitRosterDesignationTransitionProposal':
      return routeRosterCommand(ctx, command);
    case 'CommitReleaseProposal':
      return routeContractCommand(ctx, command);
    case 'CommitWaivePlayerProposal':
    case 'SubmitWaiverClaim':
    case 'ResolveWaivers':
      return routeWaiverCommand(ctx, command);
    case 'SubmitMarketInquiry':
    case 'PostTradeOffer':
    case 'RequestTradeResponse':
    case 'AnswerTradeOffer':
    case 'CommitTradeAgreement':
      return routeTradeCommand(ctx, command);
    case 'SubmitContractOffer':
    case 'WithdrawContractOffer':
    case 'ResolveFreeAgencyMarket':
    case 'CommitContractSigning':
      return routeFreeAgencyCommand(ctx, command);
    case 'AskScoutingQuestion':
    case 'AssignScoutingEvaluation':
    case 'ResolveScoutingAssignment':
      return routeScoutingCommand(ctx, command);
    case 'CommitDraftBoardProposal':
      return routeDraftBoardCommand(ctx, command);
    case 'OpenDraft':
    case 'MakeDraftSelection':
      return routeDraftCommand(ctx, command);
    default: {
      const unreachable: never = command;
      throw new Error(
        `unroutable command type: ${String((unreachable as CommandPayloadBase).type)}`,
      );
    }
  }
};
