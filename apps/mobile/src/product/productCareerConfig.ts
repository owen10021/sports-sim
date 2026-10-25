import {
  PRODUCTION_CLUB_IDENTITIES,
  productionGmPersonId,
} from '@sport-sim/league-content';
import {
  PACKAGE_E_SEED,
  SYNTHETIC_PACKAGE_E_RULESET,
  entityId,
  type EntityId,
} from '@sport-sim/sim-core';
import type { TeamIdentityColors } from '../design/teamTheme';

export interface PlayableFranchise {
  readonly organizationId: EntityId;
  readonly gmPersonId: EntityId;
  readonly displayName: string;
  readonly abbreviation: string;
  readonly colors: TeamIdentityColors;
}

export const PACKAGE_F_PRODUCT_DATABASE = 'sport-sim-product.db';

export const PACKAGE_F_CAREER_SEED = PACKAGE_E_SEED;
export const PACKAGE_F_CAREER_RULESET = SYNTHETIC_PACKAGE_E_RULESET;

export const PACKAGE_F_PLAYABLE_FRANCHISES: readonly PlayableFranchise[] = [
  {
    organizationId: entityId('org-northfield'),
    gmPersonId: entityId('person-nf-gm'),
    displayName: 'Northfield Ironmen',
    abbreviation: 'NFD',
    colors: { primary: '#E3B93C', secondary: '#6B8F71' },
  },
  {
    organizationId: entityId('org-southport'),
    gmPersonId: entityId('person-sp-gm'),
    displayName: 'Southport Gulls',
    abbreviation: 'SPT',
    colors: { primary: '#6FB3F2', secondary: '#A9C6DF' },
  },
];

/** Rights-safe 32-club catalog for the production universe. The app keeps the
 * accepted synthetic default until the real Aug. 5 population can materialize. */
export const PRODUCTION_PLAYABLE_FRANCHISES: readonly PlayableFranchise[] =
  PRODUCTION_CLUB_IDENTITIES.map((club) => ({
    organizationId: entityId(club.clubId),
    gmPersonId: entityId(productionGmPersonId(club.clubId)),
    displayName: club.displayName,
    abbreviation: club.abbreviation,
    colors: {
      primary: club.palette.primary,
      secondary: club.palette.secondary,
    },
  }));
