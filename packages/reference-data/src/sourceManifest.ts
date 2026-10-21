import {
  PRESEASON_REFERENCE_CUTOFF,
  PRESEASON_REFERENCE_TIME_ZONE,
  type ReferenceSourceKind,
} from './types';

export const PRESEASON_TRANSACTION_CATEGORIES = [
  'signings',
  'waivers',
  'terminations',
  'trades',
  'reserve_list',
] as const;

export type PreseasonTransactionCategory =
  (typeof PRESEASON_TRANSACTION_CATEGORIES)[number];

export type PreseasonAcquisitionSourceRole =
  | 'league_calendar'
  | 'league_transactions'
  | 'historical_roster_anchor'
  | 'official_club_announcement'
  | 'contract_cross_check'
  | 'transaction_cross_check';

export type PreseasonAcquisitionSourceV1 = {
  readonly sourceId: string;
  readonly role: PreseasonAcquisitionSourceRole;
  readonly kind: ReferenceSourceKind;
  readonly locator: string;
  readonly retrievedAt: string;
  readonly effectiveAt: string;
  readonly transactionCategory?: PreseasonTransactionCategory;
};

export type PreseasonClubAcquisitionV1 = {
  readonly referenceClubId: string;
  readonly displayName: string;
  readonly officialClubLocator: string;
  readonly leagueTransactionSourceIds: readonly string[];
};

export type PreseasonClubAcquisitionIndexV1 = {
  readonly historicalStateMethod: 'post_cutoff_anchor_reverse_dated_transactions';
  readonly historicalRosterAnchorSourceId: string;
  readonly clubs: readonly PreseasonClubAcquisitionV1[];
};

export type PreseasonAcquisitionSourceManifestV1 = {
  readonly version: 1;
  readonly cutoff: typeof PRESEASON_REFERENCE_CUTOFF;
  readonly timeZone: typeof PRESEASON_REFERENCE_TIME_ZONE;
  readonly currentRosterProofAllowed: false;
  readonly clubAcquisition: PreseasonClubAcquisitionIndexV1;
  readonly sources: readonly PreseasonAcquisitionSourceV1[];
};

const SOURCE_KINDS: readonly ReferenceSourceKind[] = [
  'official_league',
  'official_club',
  'contract_reference',
  'stat_reference',
  'other',
];

const SOURCE_ROLES: readonly PreseasonAcquisitionSourceRole[] = [
  'league_calendar',
  'league_transactions',
  'historical_roster_anchor',
  'official_club_announcement',
  'contract_cross_check',
  'transaction_cross_check',
];

const asRecord = (value: unknown, path: string): Record<string, unknown> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
};

const asText = (value: unknown, path: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${path} must be a non-empty string`);
  }
  return value;
};

const asInstant = (value: unknown, path: string): string => {
  const text = asText(value, path);
  if (!Number.isFinite(Date.parse(text))) {
    throw new TypeError(`${path} must be an ISO instant with timezone`);
  }
  return text;
};

const parseSource = (
  value: unknown,
  index: number,
): PreseasonAcquisitionSourceV1 => {
  const path = `sources[${index}]`;
  const row = asRecord(value, path);
  if (row.role === 'current_roster') {
    throw new TypeError(
      'a current roster page cannot serve as proof of historical August 5 membership',
    );
  }
  const role = asText(row.role, `${path}.role`);
  if (!SOURCE_ROLES.includes(role as PreseasonAcquisitionSourceRole)) {
    throw new TypeError(
      `${path}.role is not supported for historical acquisition`,
    );
  }
  const kind = asText(row.kind, `${path}.kind`);
  if (!SOURCE_KINDS.includes(kind as ReferenceSourceKind)) {
    throw new TypeError(`${path}.kind is not supported`);
  }
  const effectiveAt = asInstant(row.effectiveAt, `${path}.effectiveAt`);
  if (
    role !== 'historical_roster_anchor' &&
    Date.parse(effectiveAt) > Date.parse(PRESEASON_REFERENCE_CUTOFF)
  ) {
    throw new TypeError(`${path}.effectiveAt is after the preseason cutoff`);
  }
  if (
    role === 'historical_roster_anchor' &&
    Date.parse(effectiveAt) <= Date.parse(PRESEASON_REFERENCE_CUTOFF)
  ) {
    throw new TypeError(
      `${path}.effectiveAt must be after the preseason cutoff for reverse reconstruction`,
    );
  }

  const transactionCategory =
    row.transactionCategory === undefined
      ? undefined
      : asText(row.transactionCategory, `${path}.transactionCategory`);
  if (
    transactionCategory !== undefined &&
    !PRESEASON_TRANSACTION_CATEGORIES.includes(
      transactionCategory as PreseasonTransactionCategory,
    )
  ) {
    throw new TypeError(`${path}.transactionCategory is unsupported`);
  }
  if (role === 'league_transactions' && transactionCategory === undefined) {
    throw new TypeError(
      `${path} league transaction source requires a category`,
    );
  }

  return {
    sourceId: asText(row.sourceId, `${path}.sourceId`),
    role: role as PreseasonAcquisitionSourceRole,
    kind: kind as ReferenceSourceKind,
    locator: asText(row.locator, `${path}.locator`),
    retrievedAt: asInstant(row.retrievedAt, `${path}.retrievedAt`),
    effectiveAt,
    ...(transactionCategory === undefined
      ? {}
      : {
          transactionCategory:
            transactionCategory as PreseasonTransactionCategory,
        }),
  };
};

const parseClubAcquisition = (
  value: unknown,
  transactionSources: readonly PreseasonAcquisitionSourceV1[],
  sources: readonly PreseasonAcquisitionSourceV1[],
): PreseasonClubAcquisitionIndexV1 => {
  const row = asRecord(value, 'sourceManifest.clubAcquisition');
  if (
    row.historicalStateMethod !==
    'post_cutoff_anchor_reverse_dated_transactions'
  ) {
    throw new TypeError(
      'sourceManifest.clubAcquisition.historicalStateMethod must reverse dated transactions from a post-cutoff anchor',
    );
  }
  const historicalRosterAnchorSourceId = asText(
    row.historicalRosterAnchorSourceId,
    'sourceManifest.clubAcquisition.historicalRosterAnchorSourceId',
  );
  const anchorSource = sources.find(
    (source) => source.sourceId === historicalRosterAnchorSourceId,
  );
  if (anchorSource?.role !== 'historical_roster_anchor') {
    throw new TypeError(
      'club acquisition historical roster anchor must reference a historical_roster_anchor source',
    );
  }
  if (!Array.isArray(row.leagueTransactionSourceIds)) {
    throw new TypeError(
      'sourceManifest.clubAcquisition.leagueTransactionSourceIds must be an array',
    );
  }
  const leagueTransactionSourceIds = row.leagueTransactionSourceIds.map(
    (sourceId, index) =>
      asText(
        sourceId,
        `sourceManifest.clubAcquisition.leagueTransactionSourceIds[${index}]`,
      ),
  );
  if (
    new Set(leagueTransactionSourceIds).size !==
    leagueTransactionSourceIds.length
  ) {
    throw new TypeError(
      'club acquisition transaction source ids must be unique',
    );
  }
  const transactionById = new Map(
    transactionSources.map((source) => [source.sourceId, source] as const),
  );
  for (const sourceId of leagueTransactionSourceIds) {
    if (!transactionById.has(sourceId)) {
      throw new TypeError(
        `club acquisition references non-transaction source ${sourceId}`,
      );
    }
  }
  const categories = new Set(
    leagueTransactionSourceIds.map(
      (sourceId) => transactionById.get(sourceId)!.transactionCategory,
    ),
  );
  for (const category of PRESEASON_TRANSACTION_CATEGORIES) {
    if (!categories.has(category)) {
      throw new TypeError(
        `club acquisition transaction sources do not cover ${category}`,
      );
    }
  }
  if (
    leagueTransactionSourceIds.length !==
    PRESEASON_TRANSACTION_CATEGORIES.length
  ) {
    throw new TypeError(
      'club acquisition must bind exactly one official league source per transaction category',
    );
  }

  if (!Array.isArray(row.clubs) || row.clubs.length !== 32) {
    throw new TypeError(
      'sourceManifest.clubAcquisition.clubs must contain exactly 32 clubs',
    );
  }
  const seenIds = new Set<string>();
  const clubs = row.clubs.map((value, index): PreseasonClubAcquisitionV1 => {
    const path = `sourceManifest.clubAcquisition.clubs[${index}]`;
    const club = asRecord(value, path);
    const referenceClubId = asText(
      club.referenceClubId,
      `${path}.referenceClubId`,
    );
    if (seenIds.has(referenceClubId)) {
      throw new TypeError(`duplicate acquisition club id: ${referenceClubId}`);
    }
    seenIds.add(referenceClubId);
    const officialClubLocator = asText(
      club.officialClubLocator,
      `${path}.officialClubLocator`,
    );
    if (!officialClubLocator.startsWith('https://')) {
      throw new TypeError(`${path}.officialClubLocator must use https`);
    }
    return {
      referenceClubId,
      displayName: asText(club.displayName, `${path}.displayName`),
      officialClubLocator,
      leagueTransactionSourceIds: [...leagueTransactionSourceIds],
    };
  });

  return {
    historicalStateMethod: 'post_cutoff_anchor_reverse_dated_transactions',
    historicalRosterAnchorSourceId,
    clubs,
  };
};

export const parsePreseasonAcquisitionSourceManifestV1 = (
  value: unknown,
): PreseasonAcquisitionSourceManifestV1 => {
  const row = asRecord(value, 'sourceManifest');
  if (row.version !== 1)
    throw new TypeError('sourceManifest.version must be 1');
  if (row.cutoff !== PRESEASON_REFERENCE_CUTOFF) {
    throw new TypeError(
      `sourceManifest.cutoff must be ${PRESEASON_REFERENCE_CUTOFF}`,
    );
  }
  if (row.timeZone !== PRESEASON_REFERENCE_TIME_ZONE) {
    throw new TypeError(
      `sourceManifest.timeZone must be ${PRESEASON_REFERENCE_TIME_ZONE}`,
    );
  }
  if (row.currentRosterProofAllowed !== false) {
    throw new TypeError(
      'current roster pages are not allowed as historical cutoff proof',
    );
  }
  if (!Array.isArray(row.sources) || row.sources.length === 0) {
    throw new TypeError('sourceManifest.sources must not be empty');
  }
  const sources = row.sources.map(parseSource);
  const ids = new Set<string>();
  for (const source of sources) {
    if (ids.has(source.sourceId)) {
      throw new TypeError(`duplicate source id: ${source.sourceId}`);
    }
    ids.add(source.sourceId);
  }

  if (
    !sources.some(
      (source) =>
        source.role === 'league_calendar' && source.kind === 'official_league',
    )
  ) {
    throw new TypeError('official league calendar source is required');
  }

  const transactionSources = sources.filter(
    (source) => source.role === 'league_transactions',
  );
  if (transactionSources.some((source) => source.kind !== 'official_league')) {
    throw new TypeError(
      'league transaction sources must be official league sources',
    );
  }
  for (const category of PRESEASON_TRANSACTION_CATEGORIES) {
    if (
      !transactionSources.some(
        (source) => source.transactionCategory === category,
      )
    ) {
      throw new TypeError(
        `official league transaction source missing ${category}`,
      );
    }
  }

  if (
    !sources.some(
      (source) =>
        source.role === 'contract_cross_check' &&
        source.kind === 'contract_reference',
    )
  ) {
    throw new TypeError('contract reference cross-check source is required');
  }

  const anchorSources = sources.filter(
    (source) => source.role === 'historical_roster_anchor',
  );
  if (anchorSources.length !== 1) {
    throw new TypeError(
      'exactly one historical roster anchor source is required for reverse reconstruction',
    );
  }

  const clubAcquisition = parseClubAcquisition(
    row.clubAcquisition,
    transactionSources,
    sources,
  );

  return {
    version: 1,
    cutoff: PRESEASON_REFERENCE_CUTOFF,
    timeZone: PRESEASON_REFERENCE_TIME_ZONE,
    currentRosterProofAllowed: false,
    clubAcquisition,
    sources,
  };
};
