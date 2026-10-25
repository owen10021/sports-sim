import {
  DECISION_CATEGORIES,
  DECISION_RIGHTS,
  type OrganizationSubstrateSeed,
  type SeedAuthorityGrant,
  type SeedEntity,
  type SeedRoleEpisode,
} from '@sport-sim/sim-core';

export type ProductionFrontOfficeSubstrate = {
  readonly initialEntities: readonly SeedEntity[];
  readonly organizationSubstrate: OrganizationSubstrateSeed;
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

export const productionOwnerPersonId = (clubId: string): string =>
  `person-${clubId}-owner-seat`;

export const productionGmPersonId = (clubId: string): string =>
  `person-${clubId}-gm-seat`;

const GM_EXCLUDED_CATEGORIES = new Set([
  'organizational_authority',
  'medical_clearance',
  'workload_usage',
]);

const GM_RIGHTS = DECISION_RIGHTS.filter((right) => right !== 'veto');

export const productionFrontOfficeSubstrate = (
  clubIds: readonly string[],
  effectiveFrom: string,
): ProductionFrontOfficeSubstrate => {
  const initialEntities: SeedEntity[] = [];
  const roleEpisodes: SeedRoleEpisode[] = [];
  const authorityGrants: SeedAuthorityGrant[] = [];

  for (const clubId of [...clubIds].sort(compareText)) {
    const ownerId = productionOwnerPersonId(clubId);
    const gmId = productionGmPersonId(clubId);
    initialEntities.push(
      { id: ownerId, kind: 'person', name: 'Owner' },
      { id: gmId, kind: 'person', name: 'General Manager' },
    );
    roleEpisodes.push(
      {
        id: `role-${clubId}-owner-seat`,
        personId: ownerId,
        organizationId: clubId,
        role: 'owner',
        title: 'Owner',
        startDate: effectiveFrom,
        endDate: null,
      },
      {
        id: `role-${clubId}-gm-seat`,
        personId: gmId,
        organizationId: clubId,
        role: 'general_manager',
        title: 'General Manager',
        startDate: effectiveFrom,
        endDate: null,
      },
    );
    for (const category of DECISION_CATEGORIES) {
      authorityGrants.push({
        id: `grant-${clubId}-owner-${category}`,
        personId: ownerId,
        organizationId: clubId,
        category,
        rights: DECISION_RIGHTS,
        transferable: true,
        effectiveFrom,
        effectiveUntil: null,
        sourcePersonId: null,
        revision: 1,
      });
      if (GM_EXCLUDED_CATEGORIES.has(category)) continue;
      authorityGrants.push({
        id: `grant-${clubId}-gm-${category}`,
        personId: gmId,
        organizationId: clubId,
        category,
        rights: GM_RIGHTS,
        transferable: true,
        effectiveFrom,
        effectiveUntil: null,
        sourcePersonId: ownerId,
        revision: 1,
      });
    }
  }

  return {
    initialEntities: initialEntities.sort((a, b) => compareText(a.id, b.id)),
    organizationSubstrate: {
      roleEpisodes: roleEpisodes.sort((a, b) => compareText(a.id, b.id)),
      authorityGrants: authorityGrants.sort((a, b) => compareText(a.id, b.id)),
    },
  };
};
