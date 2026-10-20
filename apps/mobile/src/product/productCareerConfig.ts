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
