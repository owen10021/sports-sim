/**
 * Turns the knowledge-safe Command Center read models into the rows the screen renders:
 * plain words, club names instead of ids, and no invented work. Pure presentation.
 */
import type {
  GameResultEntry,
  NeedsYouEntry,
  PackageFCommandCenterView,
  PackageFOrganizationDirectory,
  PackageFReturningBriefing,
} from '@sport-sim/sim-core';
import { formatSimDate } from '../design/formatters';
import type { Tone } from '../design/tone';

export interface RowModel {
  /** Stable id for list keys and tests; never shown to the player. */
  readonly id: string;
  readonly title: string;
  readonly detail?: string;
  readonly status?: string;
  readonly tone: Tone;
}

export interface CommandCenterModel {
  readonly calm: boolean;
  readonly calmMessage: string | null;
  readonly needsYou: readonly RowModel[];
  readonly whatChanged: readonly RowModel[];
  readonly whatsNext: readonly RowModel[];
  readonly aroundLeague: readonly RowModel[];
}

const UNKNOWN_CLUB = 'an unknown club';

const clubName = (
  directory: PackageFOrganizationDirectory,
  organizationId: string,
): string =>
  directory.organizations.find((o) => o.organizationId === organizationId)
    ?.name ?? UNKNOWN_CLUB;

const capitalize = (text: string): string =>
  text.length === 0 ? text : text[0]!.toUpperCase() + text.slice(1);

/** The calendar day before an ISO date (a proposal deadline is exclusive). */
const dayBefore = (isoDate: string): string => {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (y === undefined || m === undefined || d === undefined) return isoDate;
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d - 1);
  const pad = (n: number, width: number) => String(n).padStart(width, '0');
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
};

const needsYouRow = (
  entry: NeedsYouEntry,
  today: string,
  directory: PackageFOrganizationDirectory,
): RowModel => {
  if (entry.kind === 'game_plan_due') {
    const opponent = clubName(directory, entry.opponentOrganizationId);
    return {
      id: entry.id,
      title: `Game plan due against ${opponent}`,
      status: entry.fixtureDate === today ? 'Due today' : 'Overdue',
      detail: `${entry.home ? 'Home' : 'Away'} game, ${formatSimDate(entry.fixtureDate)}`,
      tone: 'accent',
    };
  }
  return {
    id: entry.id,
    title: `${capitalize(entry.category.replace(/_/g, ' '))} proposal waiting for your approval`,
    status: 'Needs approval',
    detail:
      entry.expiresAt === null
        ? 'No deadline'
        : `Open until ${formatSimDate(dayBefore(entry.expiresAt), 'short')}`,
    tone: 'accent',
  };
};

const resultWords: Record<GameResultEntry['result'], string> = {
  win: 'Won',
  loss: 'Lost',
  tie: 'Tied',
};
const resultStatus: Record<GameResultEntry['result'], string> = {
  win: 'Win',
  loss: 'Loss',
  tie: 'Tie',
};
const resultTone: Record<GameResultEntry['result'], Tone> = {
  win: 'good',
  loss: 'danger',
  tie: 'neutral',
};

const resultTitle = (
  entry: GameResultEntry,
  directory: PackageFOrganizationDirectory,
): string =>
  `${resultWords[entry.result]} ${entry.ownScore}-${entry.opponentScore} against ${clubName(directory, entry.opponentOrganizationId)}`;

export function buildCommandCenterModel(
  view: PackageFCommandCenterView,
  directory: PackageFOrganizationDirectory,
): CommandCenterModel {
  const today = view.meta.asOf;
  return {
    calm: view.calm,
    calmMessage: view.calm
      ? 'Nothing needs you right now. Continue when you are ready.'
      : null,
    needsYou: view.needsYou.map((e) => needsYouRow(e, today, directory)),
    whatChanged: view.whatChanged.map((entry) => ({
      id: entry.id,
      title: resultTitle(entry, directory),
      status: resultStatus[entry.result],
      detail: formatSimDate(entry.playedAt, 'short'),
      tone: resultTone[entry.result],
    })),
    whatsNext: view.whatsNext.map((entry) =>
      entry.kind === 'fixture'
        ? {
            id: entry.id,
            title: `${entry.home ? 'Vs' : 'At'} ${clubName(directory, entry.opponentOrganizationId)}`,
            detail: formatSimDate(entry.fixtureDate),
            tone: 'neutral',
          }
        : {
            id: entry.id,
            title: 'Proposal deadline',
            detail: `Last day to act: ${formatSimDate(entry.lastLiveDay)}`,
            tone: 'neutral',
          },
    ),
    aroundLeague: view.aroundLeague.map((entry) => ({
      id: entry.id,
      title: `${clubName(directory, entry.homeOrganizationId)} ${entry.homeScore}, ${clubName(directory, entry.awayOrganizationId)} ${entry.awayScore}`,
      detail: `Final, ${formatSimDate(entry.playedAt, 'short')}`,
      tone: 'neutral',
    })),
  };
}

export interface BriefingRow {
  readonly label: string;
  readonly value: string;
}

export interface BriefingModel {
  readonly title: string;
  readonly rows: readonly BriefingRow[];
}

const nextStop = (
  boundary: PackageFReturningBriefing['nextBoundary'],
): string => {
  const date = formatSimDate(boundary.targetDate, 'short');
  switch (boundary.kind) {
    case 'decision':
      return 'A decision is waiting';
    case 'fixture':
      return `Game day, ${date}`;
    case 'deadline':
      return `Deadline, ${date}`;
    case 'calendar':
      return `Next checkpoint, ${date}`;
  }
};

/** Where the save stands, in four lines. No time passes by reading it. */
export function buildBriefingModel(
  briefing: PackageFReturningBriefing,
  directory: PackageFOrganizationDirectory,
): BriefingModel {
  const waiting = briefing.decisionsWaiting.length;
  return {
    title: 'Where things stand',
    rows: [
      { label: 'Today', value: formatSimDate(briefing.simDate, 'long') },
      {
        label: 'Last result',
        value:
          briefing.lastResult === null
            ? 'No games played yet'
            : resultTitle(briefing.lastResult, directory),
      },
      {
        label: 'Waiting on you',
        value:
          waiting === 0
            ? 'Nothing'
            : `${waiting} ${waiting === 1 ? 'decision' : 'decisions'}`,
      },
      { label: 'Next stop', value: nextStop(briefing.nextBoundary) },
    ],
  };
}
