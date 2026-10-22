export const PRESEASON_REFERENCE_CUTOFF = '2026-08-05T23:59:59-04:00' as const;
export const PRESEASON_REFERENCE_TIME_ZONE = 'America/New_York' as const;

export type ReferenceSourceKind =
  | 'official_league'
  | 'official_club'
  | 'contract_reference'
  | 'stat_reference'
  | 'other';

export type ReferenceSourceManifestEntryV1 = {
  readonly sourceId: string;
  readonly kind: ReferenceSourceKind;
  readonly locator: string;
  readonly retrievedAt: string;
  readonly effectiveAt: string;
};

export type ReferenceSourceManifestV1 = {
  readonly version: 1;
  readonly sources: readonly ReferenceSourceManifestEntryV1[];
};

export type ReferenceSourceFactV1<T> = {
  readonly value: T;
  readonly effectiveAt: string;
  readonly sourceIds: readonly string[];
};

export type ReferenceCapAdjustmentKind =
  'carryover' | 'league_adjustment' | 'other';

export type ReferenceClubCapAdjustmentV1 = {
  readonly adjustmentId: string;
  readonly season: number;
  readonly direction: 'credit' | 'debit';
  readonly amount: number;
  readonly kind: ReferenceCapAdjustmentKind;
  readonly reason: string;
};

export type ReferenceClubV1 = {
  readonly referenceClubId: string;
  readonly slot: number;
  readonly displayName: ReferenceSourceFactV1<string>;
  /** Sourced statement of club-specific cap inputs; a sourced empty list proves none. */
  readonly capAdjustments?: ReferenceSourceFactV1<
    readonly ReferenceClubCapAdjustmentV1[]
  >;
};

export type ReferenceLeagueEntryV1 =
  | {
      readonly kind: 'drafted';
      readonly draftSeason: number;
      readonly round: number;
    }
  | {
      readonly kind: 'undrafted';
      readonly entrySeason: number;
    }
  | {
      readonly kind: 'other';
      readonly entrySeason: number;
    };

export type ReferencePlayerV1 = {
  readonly referencePlayerId: string;
  readonly displayName: ReferenceSourceFactV1<string>;
  readonly position: ReferenceSourceFactV1<string>;
  readonly dateOfBirth: ReferenceSourceFactV1<string>;
  /** Legacy/display experience field; production CBA logic must not substitute this for service facts. */
  readonly experienceSeasons: ReferenceSourceFactV1<number>;
  readonly creditedSeasons?: ReferenceSourceFactV1<number>;
  readonly accruedSeasons?: ReferenceSourceFactV1<number>;
  readonly leagueEntry?: ReferenceSourceFactV1<ReferenceLeagueEntryV1>;
  readonly heightInches?: ReferenceSourceFactV1<number>;
  readonly weightPounds?: ReferenceSourceFactV1<number>;
  readonly contractId?: string;
};

export type ReferenceMembershipStatus =
  | 'active'
  | 'reserve'
  | 'pup'
  | 'nfi'
  | 'exempt'
  | 'suspended'
  | 'practice_squad'
  | 'practice_squad_reserve'
  | 'other';

export type ReferenceMembershipV1 = {
  readonly playerId: string;
  readonly clubId: string;
  readonly status: ReferenceSourceFactV1<ReferenceMembershipStatus>;
};

export type ReferenceSeasonAmountV1 = {
  readonly season: number;
  readonly amount: number;
};

export type ReferenceContractV1 = {
  readonly referenceContractId: string;
  readonly playerId: string;
  readonly clubId: string;
  readonly startSeason: ReferenceSourceFactV1<number>;
  readonly endSeason: ReferenceSourceFactV1<number>;
  readonly baseSalaryBySeason: ReferenceSourceFactV1<
    readonly ReferenceSeasonAmountV1[]
  >;
  readonly signingBonus: ReferenceSourceFactV1<number>;
  readonly guaranteedAmount: ReferenceSourceFactV1<number>;
};

export type ReferenceSnapshotV1 = {
  readonly schemaVersion: 1;
  readonly snapshotId: string;
  readonly effectiveAt: typeof PRESEASON_REFERENCE_CUTOFF;
  readonly timeZone: typeof PRESEASON_REFERENCE_TIME_ZONE;
  readonly normalizedDataSchemaVersion: string;
  readonly importerVersion: string;
  readonly sourceManifest: ReferenceSourceManifestV1;
  readonly clubs: readonly ReferenceClubV1[];
  readonly players: readonly ReferencePlayerV1[];
  readonly memberships: readonly ReferenceMembershipV1[];
  readonly contracts: readonly ReferenceContractV1[];
};
