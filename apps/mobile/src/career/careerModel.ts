import type {
  PackageFHistoryIndexView,
  PackageFOrganizationDirectory,
  PackageFOrganizationMapView,
} from '@sport-sim/sim-core';
import { footballDisplayName, footballWords } from '../design/footballLanguage';
import { formatSimDate } from '../design/formatters';
import type { ProductPreferencesV1 } from '../preferences/productPreferences';

export interface CareerAuthorityRow {
  readonly area: string;
  readonly rights: string;
}

export interface CareerHistoryRow {
  readonly season: string;
  readonly detail: string;
}

export interface CareerModel {
  readonly gmName: string | null;
  readonly clubName: string;
  readonly roleTitle: string;
  readonly simDate: string;
  readonly authority: readonly CareerAuthorityRow[];
  readonly history: readonly CareerHistoryRow[];
}

const categoryLabel = (value: string): string => {
  if (value === 'contract') return 'Contracts';
  return footballWords(value);
};

const countWords = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

const FULL_CONTROL_RIGHTS = [
  'propose',
  'advise',
  'approve',
  'execute',
  'communicate',
] as const;

const authorityRightsLabel = (rights: readonly string[]): string => {
  const recorded = new Set(rights);
  if (
    recorded.size === FULL_CONTROL_RIGHTS.length &&
    FULL_CONTROL_RIGHTS.every((right) => recorded.has(right))
  )
    return 'Full control';
  return rights.map(footballWords).join(' · ');
};

export function buildCareerModel(input: {
  readonly preferences: ProductPreferencesV1;
  readonly directory: PackageFOrganizationDirectory;
  readonly organizationMap: PackageFOrganizationMapView;
  readonly historyIndex: PackageFHistoryIndexView;
  readonly view: { readonly simDate: string };
}): CareerModel {
  const club = input.directory.organizations.find(
    (organization) =>
      organization.organizationId === input.preferences.organizationId,
  );

  const ownEntries = input.organizationMap.categories
    .map((category) => ({
      category: category.category,
      person: category.people.find(
        (person) => person.personId === input.preferences.gmPersonId,
      ),
    }))
    .filter(
      (
        entry,
      ): entry is {
        category: (typeof input.organizationMap.categories)[number]['category'];
        person: NonNullable<
          (typeof input.organizationMap.categories)[number]['people'][number]
        >;
      } => entry.person !== undefined,
    );

  const gmName =
    ownEntries
      .map((entry) => footballDisplayName(entry.person.personName))
      .find((name) => name.length > 0) ?? null;

  const roleTitle =
    ownEntries
      .flatMap((entry) => entry.person.roleTitles)
      .map(footballDisplayName)
      .find((title) => title.length > 0) ?? 'General Manager';

  const authority = ownEntries
    .filter((entry) => entry.person.rights.length > 0)
    .map((entry) => ({
      area: categoryLabel(entry.category),
      rights: authorityRightsLabel(entry.person.rights),
    }))
    .sort((a, b) => a.area.localeCompare(b.area, 'en-US'));

  const history = input.historyIndex.seasons.map((season) => ({
    season: String(season.season),
    detail: [
      countWords(season.games, 'game', 'games'),
      countWords(season.transactions, 'transaction', 'transactions'),
      countWords(season.draftSelections, 'draft pick', 'draft picks'),
    ].join(' · '),
  }));

  return {
    gmName,
    clubName: footballDisplayName(club?.name ?? 'Your club'),
    roleTitle,
    simDate: formatSimDate(input.view.simDate, 'long'),
    authority,
    history,
  };
}
