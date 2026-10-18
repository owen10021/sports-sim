import type { DecisionCategory } from './authority';
import type { ApprovalRecord, ProposalRecord } from './decisions';
import { isProposalLiveAt } from './decisions';
import type { EntityId, RecordId } from './ids';
import type { FootballFixture, FootballGameRecord } from './football';
import type { LeagueRulesetManifest } from './ruleset';
import { SimDate } from './simDate';
import type { FootballWorld } from './world';
import {
  compareText,
  packageFAction,
  packageFReadMeta,
  type PackageFAction,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';

/**
 * The Command Center: what needs the viewer, what changed, what is next, and context around
 * the league. A pure, knowledge-safe projection of the viewer's OWN club state plus public
 * league facts. It never invents work: when nothing needs the viewer, `needsYou` is empty and
 * `calm` is true.
 */

const MAX_WHAT_CHANGED = 5;
const MAX_WHATS_NEXT_FIXTURES = 3;
const MAX_AROUND_LEAGUE = 5;

export interface GamePlanDueEntry {
  readonly id: string;
  readonly kind: 'game_plan_due';
  readonly fixtureId: RecordId;
  readonly fixtureDate: string;
  readonly opponentOrganizationId: EntityId;
  readonly home: boolean;
  readonly actions: readonly PackageFAction[];
}

export interface ApprovalRequiredEntry {
  readonly id: string;
  readonly kind: 'approval_required';
  readonly proposalId: RecordId;
  readonly revision: number;
  readonly category: DecisionCategory;
  readonly termsType: string;
  readonly expiresAt: string | null;
  readonly actions: readonly PackageFAction[];
}

export type NeedsYouEntry = GamePlanDueEntry | ApprovalRequiredEntry;

export interface GameResultEntry {
  readonly id: string;
  readonly kind: 'game_result';
  readonly gameId: RecordId;
  readonly fixtureId: RecordId;
  readonly playedAt: string;
  readonly opponentOrganizationId: EntityId;
  readonly ownScore: number;
  readonly opponentScore: number;
  readonly result: 'win' | 'loss' | 'tie';
}

export type WhatChangedEntry = GameResultEntry;

export interface FixtureEntry {
  readonly id: string;
  readonly kind: 'fixture';
  readonly fixtureId: RecordId;
  readonly fixtureDate: string;
  readonly opponentOrganizationId: EntityId;
  readonly home: boolean;
}

export interface ProposalDeadlineEntry {
  readonly id: string;
  readonly kind: 'proposal_deadline';
  readonly proposalId: RecordId;
  readonly state: ProposalRecord['state'];
  readonly expiresAt: string;
  /** Last day the proposal is still live (the deadline itself is exclusive). */
  readonly lastLiveDay: string;
}

export type WhatsNextEntry = FixtureEntry | ProposalDeadlineEntry;

/** Public final score of a game between other clubs; nothing else about it. */
export interface LeagueResultEntry {
  readonly id: string;
  readonly kind: 'league_result';
  readonly gameId: RecordId;
  readonly playedAt: string;
  readonly homeOrganizationId: EntityId;
  readonly awayOrganizationId: EntityId;
  readonly homeScore: number;
  readonly awayScore: number;
}

export interface PackageFCommandCenterView {
  readonly meta: PackageFReadMeta;
  readonly calm: boolean;
  readonly needsYou: readonly NeedsYouEntry[];
  readonly whatChanged: readonly WhatChangedEntry[];
  readonly whatsNext: readonly WhatsNextEntry[];
  readonly aroundLeague: readonly LeagueResultEntry[];
}

/** Highest revision of each proposal id: older revisions are history, not live work. */
const latestRevisions = (
  proposals: readonly ProposalRecord[],
): ProposalRecord[] => {
  const byId = new Map<string, ProposalRecord>();
  proposals.forEach((p) => {
    const seen = byId.get(p.id);
    if (seen === undefined || p.revision > seen.revision) byId.set(p.id, p);
  });
  return [...byId.values()];
};

const OPEN_STATES: readonly ProposalRecord['state'][] = [
  'submitted',
  'awaiting_approval',
  'authorized',
];

/** The viewer's own club proposals that are still open and live today. */
export const openOwnProposals = (
  world: FootballWorld,
  viewer: PackageFViewer,
): ProposalRecord[] =>
  latestRevisions(world.decisions.proposals).filter(
    (p) =>
      p.organizationId === viewer.organizationId &&
      OPEN_STATES.includes(p.state) &&
      isProposalLiveAt(p, world.simDate),
  );

const involves = (f: FootballFixture, org: EntityId): boolean =>
  f.homeOrganizationId === org || f.awayOrganizationId === org;

const opponentOf = (home: EntityId, away: EntityId, org: EntityId): EntityId =>
  home === org ? away : home;

const byDateThenId =
  <T extends { id: string }>(
    date: (item: T) => string,
  ): ((a: T, b: T) => number) =>
  (a, b) =>
    compareText(date(a), date(b)) || compareText(a.id, b.id);

const alreadyApproved = (
  approvals: readonly ApprovalRecord[],
  p: ProposalRecord,
  person: EntityId,
): boolean =>
  approvals.some(
    (a) =>
      a.proposalId === p.id &&
      a.proposalRevision === p.revision &&
      a.approverPersonId === person,
  );

/** Everything that genuinely needs this viewer today. Empty means the screen may be calm. */
export const collectNeedsYou = (
  world: FootballWorld,
  viewer: PackageFViewer,
): NeedsYouEntry[] => {
  const { organizationId: org, actorPersonId: actor } = viewer;
  const entries: NeedsYouEntry[] = [];

  world.football.fixtures
    .filter(
      (f) =>
        f.status === 'scheduled' &&
        involves(f, org) &&
        f.fixtureDate <= world.simDate &&
        !world.football.gamePlans.some(
          (plan) => plan.fixtureId === f.id && plan.organizationId === org,
        ),
    )
    .sort(byDateThenId((f) => f.fixtureDate))
    .forEach((f) =>
      entries.push({
        id: `game_plan_due:${f.id}`,
        kind: 'game_plan_due',
        fixtureId: f.id,
        fixtureDate: f.fixtureDate,
        opponentOrganizationId: opponentOf(
          f.homeOrganizationId,
          f.awayOrganizationId,
          org,
        ),
        home: f.homeOrganizationId === org,
        actions: [
          packageFAction(
            world,
            viewer,
            'commit_game_plan',
            'scheme',
            'execute',
          ),
          packageFAction(
            world,
            viewer,
            'propose_game_plan',
            'scheme',
            'propose',
          ),
        ],
      }),
    );

  openOwnProposals(world, viewer)
    .filter(
      (p) =>
        p.state === 'awaiting_approval' &&
        p.requiredApproverPersonIds.includes(actor) &&
        !alreadyApproved(world.decisions.approvals, p, actor),
    )
    .sort(
      (a, b) =>
        compareText(a.expiresAt ?? '9999-12-31', b.expiresAt ?? '9999-12-31') ||
        compareText(a.id, b.id),
    )
    .forEach((p) =>
      entries.push({
        id: `approval_required:${p.id}`,
        kind: 'approval_required',
        proposalId: p.id,
        revision: p.revision,
        category: p.category,
        termsType: p.termsType,
        expiresAt: p.expiresAt,
        actions: [
          packageFAction(
            world,
            viewer,
            'approve_proposal',
            p.category,
            'approve',
          ),
        ],
      }),
    );

  return entries;
};

const resultOf = (own: number, other: number): GameResultEntry['result'] =>
  own > other ? 'win' : own < other ? 'loss' : 'tie';

const toGameResult = (
  g: FootballGameRecord,
  org: EntityId,
): GameResultEntry => {
  const home = g.homeOrganizationId === org;
  const ownScore = home ? g.homeScore : g.awayScore;
  const opponentScore = home ? g.awayScore : g.homeScore;
  return {
    id: `game_result:${g.id}`,
    kind: 'game_result',
    gameId: g.id,
    fixtureId: g.fixtureId,
    playedAt: g.playedAt,
    opponentOrganizationId: opponentOf(
      g.homeOrganizationId,
      g.awayOrganizationId,
      org,
    ),
    ownScore,
    opponentScore,
    result: resultOf(ownScore, opponentScore),
  };
};

/** The viewer's own results, newest first. `sinceSimDate` is exclusive. */
export const ownGameResults = (
  world: FootballWorld,
  viewer: PackageFViewer,
  sinceSimDate?: string,
): GameResultEntry[] =>
  world.football.games
    .filter(
      (g) =>
        (g.homeOrganizationId === viewer.organizationId ||
          g.awayOrganizationId === viewer.organizationId) &&
        (sinceSimDate === undefined || g.playedAt > sinceSimDate),
    )
    .map((g) => toGameResult(g, viewer.organizationId))
    .sort(
      (a, b) => compareText(b.playedAt, a.playedAt) || compareText(a.id, b.id),
    );

const previousDay = (iso: string): string =>
  SimDate.parse(iso).addDays(-1).toISO();

/** Own live proposals with a deadline the viewer authored or must approve. */
export const ownDeadlineEntries = (
  world: FootballWorld,
  viewer: PackageFViewer,
): ProposalDeadlineEntry[] =>
  openOwnProposals(world, viewer)
    .filter(
      (p) =>
        p.expiresAt !== null &&
        (p.authorPersonId === viewer.actorPersonId ||
          p.requiredApproverPersonIds.includes(viewer.actorPersonId)),
    )
    .map((p) => ({
      id: `proposal_deadline:${p.id}`,
      kind: 'proposal_deadline' as const,
      proposalId: p.id,
      state: p.state,
      expiresAt: p.expiresAt as string,
      lastLiveDay: previousDay(p.expiresAt as string),
    }))
    .sort(byDateThenId((e) => e.lastLiveDay));

export const buildCommandCenterView = (
  world: FootballWorld,
  viewer: PackageFViewer,
  _ruleset: LeagueRulesetManifest,
  sinceSimDate?: string,
): PackageFCommandCenterView => {
  const meta = packageFReadMeta(world, viewer);
  const org = viewer.organizationId;
  const needsYou = collectNeedsYou(world, viewer);

  const fixtures: FixtureEntry[] = world.football.fixtures
    .filter((f) => f.status === 'scheduled' && involves(f, org))
    .sort(byDateThenId((f) => f.fixtureDate))
    .slice(0, MAX_WHATS_NEXT_FIXTURES)
    .map((f) => ({
      id: `fixture:${f.id}`,
      kind: 'fixture' as const,
      fixtureId: f.id,
      fixtureDate: f.fixtureDate,
      opponentOrganizationId: opponentOf(
        f.homeOrganizationId,
        f.awayOrganizationId,
        org,
      ),
      home: f.homeOrganizationId === org,
    }));
  const nextDate = (e: WhatsNextEntry): string =>
    e.kind === 'fixture' ? e.fixtureDate : e.lastLiveDay;
  const whatsNext = [...fixtures, ...ownDeadlineEntries(world, viewer)].sort(
    (a, b) =>
      compareText(nextDate(a), nextDate(b)) ||
      compareText(a.kind, b.kind) ||
      compareText(a.id, b.id),
  );

  const aroundLeague: LeagueResultEntry[] = world.football.games
    .filter((g) => g.homeOrganizationId !== org && g.awayOrganizationId !== org)
    .map((g) => ({
      id: `league_result:${g.id}`,
      kind: 'league_result' as const,
      gameId: g.id,
      playedAt: g.playedAt,
      homeOrganizationId: g.homeOrganizationId,
      awayOrganizationId: g.awayOrganizationId,
      homeScore: g.homeScore,
      awayScore: g.awayScore,
    }))
    .sort(
      (a, b) => compareText(b.playedAt, a.playedAt) || compareText(a.id, b.id),
    )
    .slice(0, MAX_AROUND_LEAGUE);

  return {
    meta,
    calm: needsYou.length === 0,
    needsYou,
    whatChanged: ownGameResults(world, viewer, sinceSimDate).slice(
      0,
      MAX_WHAT_CHANGED,
    ),
    whatsNext,
    aroundLeague,
  };
};
