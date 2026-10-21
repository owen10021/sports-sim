import {
  PRODUCTION_CLUB_IDENTITIES,
  type ProductionClubIdentityV1,
} from '@sport-sim/league-content';

const LEGACY_ORGANIZATION_SLOT: Readonly<Record<string, number>> = {
  'org-northfield': 0,
  'org-southport': 1,
};

/** Presentation-only bridge. Production org ids may use the stable club-NN identity directly. */
export function clubIdentityForOrganization(
  organizationId: string,
): ProductionClubIdentityV1 | null {
  const legacySlot = LEGACY_ORGANIZATION_SLOT[organizationId];
  if (legacySlot !== undefined)
    return PRODUCTION_CLUB_IDENTITIES[legacySlot] ?? null;
  return (
    PRODUCTION_CLUB_IDENTITIES.find((club) => club.clubId === organizationId) ??
    null
  );
}
