export type FictionalNameTier = 'cornerstone' | 'starter' | 'depth';

export type FictionalPersonIdentityV1 = {
  readonly personId: string;
  readonly displayName: string;
  readonly position: string;
  readonly birthDate: string;
  readonly clubId: string | null;
  readonly heightInches?: number;
  readonly weightPounds?: number;
};

export type FictionalClubIdentityV1 = {
  readonly clubId: string;
  readonly slot: number;
};

export type LeagueContentV1 = {
  readonly schemaVersion: 1;
  readonly compilerVersion: string;
  readonly identitySeedVersion: string;
  readonly namePolicyVersion: string;
  readonly sourceSnapshotHash: string;
  readonly clubs: readonly FictionalClubIdentityV1[];
  readonly people: readonly FictionalPersonIdentityV1[];
  readonly contentHash: string;
};

export type FictionalIdentityConfig = {
  readonly compilerVersion: string;
  readonly identitySeedVersion: string;
  readonly namePolicyVersion: string;
  /** Development-only tier decisions. Reference ids never enter LeagueContentV1. */
  readonly nameTierByReferencePlayerId?: Readonly<
    Record<string, FictionalNameTier>
  >;
};

export type NameEchoStrategy =
  | 'cornerstone_both'
  | 'cornerstone_first'
  | 'cornerstone_last'
  | 'starter_initials'
  | 'starter_cadence'
  | 'depth_independent';

export type FictionalNameReviewEntryV1 = {
  readonly personId: string;
  readonly referencePlayerId: string;
  readonly referenceDisplayName: string;
  readonly fictionalDisplayName: string;
  readonly tier: FictionalNameTier;
  readonly strategy: NameEchoStrategy;
  readonly similarityBp: number;
  readonly requiresHumanReview: boolean;
};

export type FictionalIdentityReviewV1 = {
  readonly entries: readonly FictionalNameReviewEntryV1[];
  readonly closestEchoes: readonly FictionalNameReviewEntryV1[];
};

export type FictionalIdentityCompileResult = {
  readonly content: LeagueContentV1;
  /** Development-only; must never be serialized into the commercial content pack. */
  readonly review: FictionalIdentityReviewV1;
};
