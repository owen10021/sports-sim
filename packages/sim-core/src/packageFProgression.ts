import type { LeagueRulesetManifest } from './ruleset';
import { SimDate } from './simDate';
import type { FootballWorld } from './world';
import {
  collectNeedsYou,
  ownDeadlineEntries,
  ownGameResults,
  type GameResultEntry,
  type NeedsYouEntry,
} from './packageFCommandCenter';
import {
  compareText,
  packageFReadMeta,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';

/**
 * Where "Continue" may legally go next. This is a pure description of the kernel's own
 * AdvanceDays rules (1..maxAdvanceDaysPerCommand days; time may stop at but never pass an
 * unresolved scheduled game). It does not advance time, resolve a game, or draw RNG; the
 * kernel remains the only authority and re-checks every command.
 */
export type PackageFBoundaryKind =
  'decision' | 'fixture' | 'deadline' | 'calendar';

export interface PackageFProgressionBoundary {
  readonly kind: PackageFBoundaryKind;
  /** The date Continue would stop on (today when nothing may advance). */
  readonly targetDate: string;
  /** Largest legal AdvanceDays value; 0 means time cannot advance until something is done. */
  readonly maxAdvanceDays: number;
  /** Stable ids of the entries that define this boundary. */
  readonly blockingIds: readonly string[];
}

const daysBetween = (from: string, to: string): number =>
  SimDate.parse(to).daysSince(SimDate.parse(from));

export const nextMeaningfulBoundary = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
): PackageFProgressionBoundary => {
  packageFReadMeta(world, viewer);
  const today = world.simDate;
  const maxPerCommand = ruleset.rules.maxAdvanceDaysPerCommand;

  // A decision the viewer owes is the most meaningful stop: nothing should slide past it.
  const needs = collectNeedsYou(world, viewer);
  if (needs.length > 0)
    return {
      kind: 'decision',
      targetDate: today,
      maxAdvanceDays: 0,
      blockingIds: needs.map((e) => e.id),
    };

  // The kernel refuses to advance past ANY unresolved scheduled game, not only the viewer's.
  const scheduled = world.football.fixtures
    .filter((f) => f.status === 'scheduled')
    .sort(
      (a, b) =>
        compareText(a.fixtureDate, b.fixtureDate) || compareText(a.id, b.id),
    );
  const first = scheduled[0];
  const fixtureBoundary: PackageFProgressionBoundary | null =
    first === undefined
      ? null
      : {
          kind: 'fixture',
          targetDate:
            daysBetween(today, first.fixtureDate) <= 0
              ? today
              : first.fixtureDate,
          maxAdvanceDays: Math.max(0, daysBetween(today, first.fixtureDate)),
          blockingIds: scheduled
            .filter((f) => f.fixtureDate === first.fixtureDate)
            .map((f) => f.id),
        };

  // A live own deadline: stop on its last live day, but only if that is still ahead of us,
  // so Continue is never stranded on a day it already reached.
  const deadline = ownDeadlineEntries(world, viewer).find(
    (e) => daysBetween(today, e.lastLiveDay) > 0,
  );
  const deadlineBoundary: PackageFProgressionBoundary | null =
    deadline === undefined
      ? null
      : {
          kind: 'deadline',
          targetDate: deadline.lastLiveDay,
          maxAdvanceDays: daysBetween(today, deadline.lastLiveDay),
          blockingIds: [deadline.id],
        };

  // The nearest stop wins; on a tie the game takes precedence. A stop further away than one
  // command may travel is not the boundary: a calm stretch just returns the legal maximum.
  const candidates = [fixtureBoundary, deadlineBoundary].filter(
    (b): b is PackageFProgressionBoundary =>
      b !== null && b.maxAdvanceDays <= maxPerCommand,
  );
  const nearest = candidates.reduce<PackageFProgressionBoundary | null>(
    (best, b) =>
      best === null || b.maxAdvanceDays < best.maxAdvanceDays ? b : best,
    null,
  );
  if (nearest !== null) return nearest;

  return {
    kind: 'calendar',
    targetDate: SimDate.parse(today).addDays(maxPerCommand).toISO(),
    maxAdvanceDays: maxPerCommand,
    blockingIds: [],
  };
};

export interface PackageFReturningBriefing {
  readonly meta: PackageFReadMeta;
  readonly simDate: string;
  readonly lastResult: GameResultEntry | null;
  readonly decisionsWaiting: readonly NeedsYouEntry[];
  readonly nextBoundary: PackageFProgressionBoundary;
}

/** Answers "where does my save stand?" for a returning player. No time passes. */
export const buildReturningBriefing = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
): PackageFReturningBriefing => ({
  meta: packageFReadMeta(world, viewer),
  simDate: world.simDate,
  lastResult: ownGameResults(world, viewer)[0] ?? null,
  decisionsWaiting: collectNeedsYou(world, viewer),
  nextBoundary: nextMeaningfulBoundary(world, viewer, ruleset),
});
