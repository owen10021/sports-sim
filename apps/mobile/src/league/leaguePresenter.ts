import type {
  OrganizationDirectoryEntry,
  PackageFSeasonHistoryView,
  PackageFTransactionFact,
} from '@sport-sim/sim-core';

export interface StandingRow {
  readonly organizationId: string;
  readonly name: string;
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
}

export const seasonFromDate = (
  simDate: string | null | undefined,
): number | null => {
  if (simDate === null || simDate === undefined) return null;
  const year = Number(simDate.slice(0, 4));
  return Number.isSafeInteger(year) && year >= 1900 ? year : null;
};

export const standingsFromSeason = (
  view: PackageFSeasonHistoryView,
  organizations: readonly OrganizationDirectoryEntry[],
): readonly StandingRow[] => {
  const rows = new Map<string, StandingRow>(
    organizations.map((organization) => [
      organization.organizationId,
      {
        organizationId: organization.organizationId,
        name: organization.name,
        wins: 0,
        losses: 0,
        ties: 0,
        pointsFor: 0,
        pointsAgainst: 0,
      },
    ]),
  );
  const update = (
    id: string,
    pointsFor: number,
    pointsAgainst: number,
  ): void => {
    const current = rows.get(id);
    if (current === undefined) return;
    rows.set(id, {
      ...current,
      wins: current.wins + (pointsFor > pointsAgainst ? 1 : 0),
      losses: current.losses + (pointsFor < pointsAgainst ? 1 : 0),
      ties: current.ties + (pointsFor === pointsAgainst ? 1 : 0),
      pointsFor: current.pointsFor + pointsFor,
      pointsAgainst: current.pointsAgainst + pointsAgainst,
    });
  };
  for (const game of view.games) {
    update(game.homeOrganizationId, game.homeScore, game.awayScore);
    update(game.awayOrganizationId, game.awayScore, game.homeScore);
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.wins - a.wins ||
      b.ties - a.ties ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst) ||
      a.name.localeCompare(b.name),
  );
};

export const transactionLabel = (
  transaction: PackageFTransactionFact,
): string => transaction.kind.replaceAll('_', ' ');
