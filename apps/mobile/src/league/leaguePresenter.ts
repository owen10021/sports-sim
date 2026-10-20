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

const ALL_DECISION_RIGHTS = [
  'propose',
  'advise',
  'approve',
  'veto',
  'execute',
  'communicate',
] as const;

const titleCase = (value: string): string =>
  value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export interface AuthorityAreaInput {
  readonly category: string;
  readonly rights: readonly string[];
}

export interface AuthorityAreaGroup {
  readonly categories: readonly string[];
  readonly summary: string;
}

export const primaryStaffRoleLabel = (
  roles: readonly { readonly title: string }[],
): string =>
  roles[0] === undefined ? 'League staff' : titleCase(roles[0].title);

const STAFF_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const staffSinceLabel = (
  roles: readonly { readonly startDate: string }[],
): string => {
  const earliest = roles
    .map((role) => role.startDate)
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort()[0];
  if (earliest === undefined) return '—';
  const year = earliest.slice(0, 4);
  const month = Number(earliest.slice(5, 7));
  const monthLabel = STAFF_MONTHS[month - 1];
  return monthLabel === undefined ? '—' : `${monthLabel} ${year}`;
};

export const authoritySummary = (rights: readonly string[]): string => {
  const unique = new Set(rights);
  const knownRights = new Set<string>(ALL_DECISION_RIGHTS);
  const hasOnlyKnownRights = [...unique].every((right) =>
    knownRights.has(right),
  );
  const missing = ALL_DECISION_RIGHTS.filter((right) => !unique.has(right));

  if (missing.length === 0 && hasOnlyKnownRights) return 'Full control';
  if (rights.length === 0) return 'No delegated authority';
  if (
    missing.length === 1 &&
    hasOnlyKnownRights &&
    unique.size === ALL_DECISION_RIGHTS.length - 1
  )
    return `All except ${missing[0]}`;
  return rights.map(titleCase).join(' · ');
};

export const authorityAreaLabel = (categories: readonly string[]): string =>
  categories.map(titleCase).join(' · ');

export const groupAuthorityAreas = (
  items: readonly AuthorityAreaInput[],
): readonly AuthorityAreaGroup[] => {
  const order: string[] = [];
  const groups = new Map<string, { categories: string[]; summary: string }>();

  for (const item of items) {
    const key = [...new Set(item.rights)].sort().join('\u0000');
    const existing = groups.get(key);
    if (existing !== undefined) {
      existing.categories.push(item.category);
      continue;
    }
    order.push(key);
    groups.set(key, {
      categories: [item.category],
      summary: authoritySummary(item.rights),
    });
  }

  return order.map((key) => groups.get(key)!);
};

type NameResolver = (id: string) => string | null;

export const transactionActivityLabel = (
  transaction: PackageFTransactionFact,
  organizationName: NameResolver,
  playerName: NameResolver,
): string => {
  const organizations = transaction.organizationIds
    .map((id) => organizationName(id))
    .filter((name): name is string => name !== null);
  const players = transaction.playerIds
    .map((id) => playerName(id))
    .filter((name): name is string => name !== null);
  const organization = organizations[0] ?? null;
  const player = players[0] ?? null;

  switch (transaction.kind) {
    case 'contract_signed':
      if (player !== null && organization !== null)
        return `${player} signed with ${organization}`;
      if (organization !== null) return `${organization} signed a player`;
      return player !== null
        ? `${player} signed a contract`
        : 'Contract signed';
    case 'contract_terminated':
      if (player !== null && organization !== null)
        return `${player}'s contract with ${organization} ended`;
      if (organization !== null) return `${organization} ended a contract`;
      return player !== null ? `${player}'s contract ended` : 'Contract ended';
    case 'waiver_opened':
      return player !== null
        ? `${player} placed on waivers`
        : 'Player placed on waivers';
    case 'waiver_resolved':
      return player !== null
        ? `Waiver process resolved for ${player}`
        : 'Waiver process resolved';
    case 'draft_selection':
      if (player !== null && organization !== null)
        return `${organization} selected ${player}`;
      return organization !== null
        ? `${organization} made a draft selection`
        : 'Draft selection made';
    case 'trade_executed':
      if (organizations.length >= 2)
        return `${organizations[0]} and ${organizations[1]} completed a trade`;
      return organization !== null
        ? `${organization} completed a trade`
        : 'Trade completed';
  }
};
