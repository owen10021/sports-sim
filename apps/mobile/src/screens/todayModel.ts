import type {
  GameResultEntry,
  NeedsYouEntry,
  PackageFCommandCenterView,
  PackageFOrganizationDirectory,
  PackageFReturningBriefing,
  PackageFRosterView,
  PackageFSeasonHistoryView,
  PackageFTradeWorkspaceView,
} from '@sport-sim/sim-core';
import { footballDisplayName } from '../design/footballLanguage';
import { formatSimDate } from '../design/formatters';
import type { Tone } from '../design/tone';

export interface TodayContext {
  readonly organizationId: string;
  readonly dueFixtureId: string | null;
  readonly dueOpponentOrganizationId?: string;
  readonly dueHome?: boolean;
}

export interface TodayMasthead {
  readonly clubName: string;
  readonly date: string;
  readonly rosterCount: number;
}

export interface TodayRow {
  readonly id: string;
  readonly title: string;
  readonly detail?: string;
  readonly status?: string;
  readonly tone: Tone;
  readonly route?: string;
}

export interface TodayModel {
  readonly masthead: TodayMasthead;
  readonly scheduleHeading: string;
  readonly primarySituation: TodayRow & {
    readonly kind: 'game' | 'decision' | 'result' | 'quiet';
  };
  readonly onDeck: readonly TodayRow[];
  readonly leaguePulse: readonly TodayRow[];
  readonly quietState: boolean;
}

export interface TodayFranchiseFacts {
  readonly record: string;
  readonly capSpace: number | null;
  readonly availablePicks: number;
}

export function buildTodayFranchiseFacts(
  history: PackageFSeasonHistoryView,
  tradeWorkspace: PackageFTradeWorkspaceView,
  organizationId: string,
  season: number,
): TodayFranchiseFacts {
  let wins = 0;
  let losses = 0;
  let ties = 0;
  for (const game of history.games) {
    const home = game.homeOrganizationId === organizationId;
    const away = game.awayOrganizationId === organizationId;
    if (!home && !away) continue;
    const ownScore = home ? game.homeScore : game.awayScore;
    const opponentScore = home ? game.awayScore : game.homeScore;
    if (ownScore > opponentScore) wins += 1;
    else if (ownScore < opponentScore) losses += 1;
    else ties += 1;
  }
  return {
    record: `${wins}-${losses}${ties > 0 ? `-${ties}` : ''}`,
    capSpace:
      tradeWorkspace.own.capBySeason.find((row) => row.season === season)
        ?.space ?? null,
    availablePicks: tradeWorkspace.own.picks.filter(
      (pick) => pick.status === 'available' && pick.season >= season,
    ).length,
  };
}

const clubName = (
  directory: PackageFOrganizationDirectory,
  organizationId: string,
): string =>
  footballDisplayName(
    directory.organizations.find(
      (club) => club.organizationId === organizationId,
    )?.name ?? 'Unknown club',
  );

const capitalize = (text: string): string =>
  text.length === 0 ? text : text[0]!.toUpperCase() + text.slice(1);

const approval = (
  entry: Extract<NeedsYouEntry, { kind: 'approval_required' }>,
): TodayModel['primarySituation'] => ({
  id: entry.id,
  kind: 'decision',
  title: `${capitalize(entry.category.replace(/_/g, ' '))} approval`,
  detail:
    entry.expiresAt === null
      ? 'Waiting on your call'
      : `Decision window closes ${formatSimDate(entry.expiresAt, 'short')}`,
  status: 'On your desk',
  tone: 'accent',
});

const gamePlan = (
  entry: Extract<NeedsYouEntry, { kind: 'game_plan_due' }>,
  directory: PackageFOrganizationDirectory,
  today: string,
): TodayModel['primarySituation'] => ({
  id: entry.id,
  kind: 'decision',
  title: `Game plan: ${clubName(directory, entry.opponentOrganizationId)}`,
  detail: `${entry.home ? 'Home' : 'Away'} - ${formatSimDate(entry.fixtureDate, 'short')}`,
  status: entry.fixtureDate === today ? 'Due today' : 'Needs attention',
  tone: 'accent',
  route: `/game/${entry.fixtureId}`,
});

const resultTitle = (
  result: GameResultEntry,
  directory: PackageFOrganizationDirectory,
): string => {
  const opponent = clubName(directory, result.opponentOrganizationId);
  if (result.result === 'win')
    return `Beat ${opponent}, ${result.ownScore}-${result.opponentScore}`;
  if (result.result === 'loss')
    return `Lost to ${opponent}, ${result.ownScore}-${result.opponentScore}`;
  return `Tied ${opponent}, ${result.ownScore}-${result.opponentScore}`;
};

const resultTone = (result: GameResultEntry['result']): Tone =>
  result === 'win' ? 'good' : result === 'loss' ? 'danger' : 'neutral';

const daysBetween = (from: string, to: string): number | null => {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.round((end - start) / 86_400_000);
};

const scheduleHeading = (
  today: string,
  entries: PackageFCommandCenterView['whatsNext'],
): string => {
  const fixture = entries.find((entry) => entry.kind === 'fixture');
  if (fixture === undefined) return 'Upcoming';
  const days = daysBetween(today, fixture.fixtureDate);
  return days !== null && days >= 0 && days <= 7 ? 'Game week' : 'Next games';
};

export function buildTodayModel(
  center: PackageFCommandCenterView,
  briefing: PackageFReturningBriefing,
  directory: PackageFOrganizationDirectory,
  roster: PackageFRosterView,
  context: TodayContext,
): TodayModel {
  const dueGame =
    context.dueFixtureId !== null &&
    context.dueOpponentOrganizationId !== undefined
      ? ({
          id: `game:${context.dueFixtureId}`,
          kind: 'game' as const,
          title: `Game day: ${clubName(directory, context.dueOpponentOrganizationId)}`,
          detail: context.dueHome === false ? 'Road game' : 'Home game',
          status: 'Today',
          tone: 'accent' as const,
          route: `/game/${context.dueFixtureId}`,
        } satisfies TodayModel['primarySituation'])
      : null;

  const waiting = center.needsYou[0];
  const waitingSituation =
    waiting === undefined
      ? null
      : waiting.kind === 'approval_required'
        ? approval(waiting)
        : gamePlan(waiting, directory, center.meta.asOf);

  const recent = center.whatChanged[0] ?? briefing.lastResult;
  const recentSituation =
    recent === null || recent === undefined
      ? null
      : ({
          id: recent.id,
          kind: 'result' as const,
          title: resultTitle(recent, directory),
          detail: formatSimDate(recent.playedAt, 'short'),
          status:
            recent.result === 'win'
              ? 'Final - win'
              : recent.result === 'loss'
                ? 'Final - loss'
                : 'Final - tie',
          tone: resultTone(recent.result),
        } satisfies TodayModel['primarySituation']);

  const quiet = {
    id: 'quiet',
    kind: 'quiet' as const,
    title: 'All caught up',
    detail: 'No decisions waiting',
    status: 'Front office clear',
    tone: 'good' as const,
  } satisfies TodayModel['primarySituation'];

  const primarySituation =
    dueGame ?? waitingSituation ?? recentSituation ?? quiet;

  return {
    masthead: {
      clubName: clubName(directory, context.organizationId),
      date: formatSimDate(briefing.simDate, 'long'),
      rosterCount: roster.rows.length,
    },
    scheduleHeading: scheduleHeading(briefing.simDate, center.whatsNext),
    primarySituation,
    onDeck: center.whatsNext.slice(0, 3).map((entry) =>
      entry.kind === 'fixture'
        ? {
            id: entry.id,
            title: `${entry.home ? 'vs' : 'at'} ${clubName(directory, entry.opponentOrganizationId)}`,
            detail: formatSimDate(entry.fixtureDate, 'short'),
            tone: 'neutral' as const,
          }
        : {
            id: entry.id,
            title: 'Proposal deadline',
            detail: formatSimDate(entry.lastLiveDay, 'short'),
            tone: 'neutral' as const,
          },
    ),
    leaguePulse: center.aroundLeague.slice(0, 3).map((entry) => ({
      id: entry.id,
      title: `${clubName(directory, entry.homeOrganizationId)} ${entry.homeScore}, ${clubName(directory, entry.awayOrganizationId)} ${entry.awayScore}`,
      detail: `Final - ${formatSimDate(entry.playedAt, 'short')}`,
      tone: 'neutral' as const,
    })),
    quietState:
      dueGame === null && waitingSituation === null && recentSituation === null,
  };
}
