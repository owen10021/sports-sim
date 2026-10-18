import {
  PACKAGE_E_SEED,
  SYNTHETIC_PACKAGE_E_RULESET,
  entityId,
  type EntityId,
} from '@sport-sim/sim-core';

export interface PlayableFranchise {
  readonly organizationId: EntityId;
  readonly gmPersonId: EntityId;
  readonly displayName: string;
}

export const PACKAGE_F_PRODUCT_DATABASE = 'sport-sim-product.db';

export const PACKAGE_F_CAREER_SEED = PACKAGE_E_SEED;
export const PACKAGE_F_CAREER_RULESET = SYNTHETIC_PACKAGE_E_RULESET;

export const PACKAGE_F_PLAYABLE_FRANCHISES: readonly PlayableFranchise[] = [
  {
    organizationId: entityId('org-northfield'),
    gmPersonId: entityId('person-nf-gm'),
    displayName: 'Northfield',
  },
  {
    organizationId: entityId('org-southport'),
    gmPersonId: entityId('person-sp-gm'),
    displayName: 'Southport',
  },
];
