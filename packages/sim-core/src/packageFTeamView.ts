import type { EntityId } from './ids';
import {
  ROSTER_STATUSES,
  currentRosterMembership,
  rosterCapacity,
  type RosterCapacity,
  type RosterStatus,
} from './roster';
import type { LeagueRulesetManifest } from './ruleset';
import type { FootballWorld } from './world';
import {
  compareText,
  packageFAction,
  packageFReadMeta,
  publicEntityName,
  type PackageFAction,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';
import {
  ageYearsOn,
  attentionFor,
  buildPackageFAssessments,
  buildPackageFContractSummary,
  buildPackageFHealth,
  createPackageFPlayerContext,
  type PackageFAttention,
  type PackageFAvailability,
  type PackageFContractSummary,
  type PackageFStaffViewSummary,
} from './packageFPlayerView';

/**
 * The team (roster) read model: one stable row per player the viewer's club has on its
 * roster. Rows hold public roster facts plus the club's OWN legitimate knowledge (clearance
 * state, staff-view counts). They carry no capability, rating, potential or medical truth,
 * and conflicting staff views are surfaced, never averaged. Pure; recomputed on demand.
 */

export interface PackageFRosterRow {
  readonly playerId: EntityId;
  readonly name: string;
  readonly primaryRole: string;
  readonly roleTags: readonly string[];
  readonly ageYears: number;
  readonly rosterStatus: RosterStatus;
  readonly contract: PackageFContractSummary | null;
  readonly availability: PackageFAvailability;
  readonly staffViews: PackageFStaffViewSummary;
  readonly attention: readonly PackageFAttention[];
}

export interface PackageFRosterView {
  readonly meta: PackageFReadMeta;
  readonly rows: readonly PackageFRosterRow[];
  /** Null when the ruleset carries no transaction rules. */
  readonly capacity: RosterCapacity | null;
  readonly actions: readonly PackageFAction[];
}

const statusRank = (status: RosterStatus): number =>
  ROSTER_STATUSES.indexOf(status);

export const buildPackageFRosterView = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
): PackageFRosterView => {
  const meta = packageFReadMeta(world, viewer);
  const ctx = createPackageFPlayerContext(world, viewer, ruleset);
  const rows = world.roster.players
    .flatMap((player): PackageFRosterRow[] => {
      const membership = currentRosterMembership(
        world.roster,
        player.personId,
        world.simDate,
      );
      if (membership?.organizationId !== viewer.organizationId) return [];
      const assessments = buildPackageFAssessments(ctx, player.personId);
      const medical = buildPackageFHealth(ctx, player.personId);
      const contract = buildPackageFContractSummary(ctx, player.personId);
      const onWaivers = world.roster.waivers.some(
        (w) => w.playerId === player.personId && w.status === 'open',
      );
      return [
        {
          playerId: player.personId,
          name: publicEntityName(world, player.personId),
          primaryRole: player.primaryRole,
          roleTags: [...player.roleTags].sort(compareText),
          ageYears: ageYearsOn(player.birthDate, world.simDate),
          rosterStatus: membership.status,
          contract,
          availability: medical.availability,
          staffViews: assessments.staffViews,
          attention: attentionFor(
            medical.availability,
            medical.needsClearance,
            assessments.staffViews,
            contract,
            onWaivers,
            true,
          ),
        },
      ];
    })
    .sort(
      (a, b) =>
        statusRank(a.rosterStatus) - statusRank(b.rosterStatus) ||
        compareText(a.primaryRole, b.primaryRole) ||
        compareText(a.playerId, b.playerId),
    );
  return {
    meta,
    rows,
    capacity:
      ruleset.rules.transactions === undefined
        ? null
        : rosterCapacity(
            world.roster,
            ruleset.rules.transactions,
            viewer.organizationId,
            world.simDate,
          ),
    actions: [
      packageFAction(
        world,
        viewer,
        'propose_roster_change',
        'roster',
        'propose',
      ),
      packageFAction(
        world,
        viewer,
        'execute_roster_change',
        'roster',
        'execute',
      ),
    ],
  };
};
