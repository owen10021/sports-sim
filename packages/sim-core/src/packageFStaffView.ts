import {
  DECISION_CATEGORIES,
  activeRightsAt,
  delegatedRightsAt,
  effectiveRightsAt,
  type AuthorityGrant,
  type DecisionCategory,
  type DecisionRight,
} from './authority';
import type { BeliefRecord } from './information';
import type { EntityId, RecordId } from './ids';
import { isBeliefVisibleTo } from './knowledgeView';
import type { RoleEpisode } from './people';
import type { RelationshipEdge, RelationshipLevel } from './relationships';
import type { FootballWorld } from './world';
import {
  compareText,
  packageFReadMeta,
  publicEntityName,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';

export interface PackageFStaffRoleView extends RoleEpisode {
  readonly personName: string;
  readonly organizationName: string;
}

export interface PackageFStaffBeliefView {
  readonly beliefId: RecordId;
  readonly authorPersonId: EntityId;
  readonly authorName: string;
  readonly subject: BeliefRecord['subject'];
  readonly assessmentType: string;
  readonly assessment: BeliefRecord['assessment'];
  readonly confidence: BeliefRecord['confidence'];
  readonly formedAt: string;
}

export interface PackageFStaffResponsibilityView {
  readonly category: DecisionCategory;
  readonly directRights: readonly DecisionRight[];
  readonly delegatedRights: readonly DecisionRight[];
}

export interface PackageFStaffWorkloadView {
  readonly capacityUnits: number;
  readonly committedUnits: number;
  readonly remainingUnits: number;
  /** Responsibilities this person is modeled as able to teach; no hidden skill score. */
  readonly responsibilityKeys: readonly string[];
}

export interface PackageFStaffPersonView {
  readonly personId: EntityId;
  readonly name: string;
  readonly active: boolean;
  readonly currentRoles: readonly PackageFStaffRoleView[];
  readonly roleHistory: readonly PackageFStaffRoleView[];
  readonly currentRights: readonly {
    readonly category: DecisionCategory;
    readonly rights: readonly DecisionRight[];
  }[];
  /** Keeps direct ownership distinct from delegated responsibility. */
  readonly responsibilities: readonly PackageFStaffResponsibilityView[];
  readonly workload: PackageFStaffWorkloadView | null;
  readonly visibleBeliefs: readonly PackageFStaffBeliefView[];
}

export interface PackageFRelationshipView {
  readonly id: RecordId;
  readonly partyA: RelationshipEdge['partyA'];
  readonly partyB: RelationshipEdge['partyB'];
  readonly dimensions: {
    readonly trust: RelationshipLevel;
    readonly professionalRespect: RelationshipLevel;
    readonly familiarity: RelationshipLevel;
    readonly alignment: RelationshipLevel;
    readonly access: RelationshipLevel;
    readonly tension: RelationshipLevel;
  };
  readonly createdAt: string;
  readonly revision: number;
}

export interface PackageFStaffRoomView {
  readonly meta: PackageFReadMeta;
  readonly people: readonly PackageFStaffPersonView[];
  readonly relationships: readonly PackageFRelationshipView[];
}

export interface PackageFOrganizationMapPerson {
  readonly personId: EntityId;
  readonly personName: string;
  readonly roleTitles: readonly string[];
  readonly rights: readonly DecisionRight[];
}

export interface PackageFOrganizationMapCategory {
  readonly category: DecisionCategory;
  readonly people: readonly PackageFOrganizationMapPerson[];
}

export interface PackageFOrganizationMapView {
  readonly meta: PackageFReadMeta;
  readonly categories: readonly PackageFOrganizationMapCategory[];
}

export interface PackageFStaffHistoryView {
  readonly meta: PackageFReadMeta;
  readonly roleEpisodes: readonly PackageFStaffRoleView[];
  readonly authorityGrants: readonly AuthorityGrant[];
  readonly careerDestinations: readonly PackageFStaffRoleView[];
}

const activeOn = (from: string, until: string | null, date: string): boolean =>
  from <= date && (until === null || date <= until);

const roleView = (
  world: FootballWorld,
  role: RoleEpisode,
): PackageFStaffRoleView => ({
  ...role,
  personName: publicEntityName(world, role.personId),
  organizationName: publicEntityName(world, role.organizationId),
});

const visibleOwnBeliefs = (
  world: FootballWorld,
  viewer: PackageFViewer,
): readonly BeliefRecord[] =>
  world.information.beliefs.filter(
    (belief) =>
      belief.organizationId === viewer.organizationId &&
      isBeliefVisibleTo(
        world,
        viewer.organizationId,
        viewer.actorPersonId,
        belief,
      ),
  );

const beliefView = (
  world: FootballWorld,
  belief: BeliefRecord,
): PackageFStaffBeliefView => ({
  beliefId: belief.id,
  authorPersonId: belief.authorPersonId,
  authorName: publicEntityName(world, belief.authorPersonId),
  subject: belief.subject,
  assessmentType: belief.assessmentType,
  assessment: belief.assessment,
  confidence: belief.confidence,
  formedAt: belief.formedAt,
});

const currentRoles = (
  world: FootballWorld,
  viewer: PackageFViewer,
): readonly RoleEpisode[] =>
  world.people.roleEpisodes
    .filter(
      (role) =>
        role.organizationId === viewer.organizationId &&
        activeOn(role.startDate, role.endDate, world.simDate),
    )
    .slice()
    .sort(
      (a, b) =>
        compareText(a.role, b.role) ||
        compareText(a.personId, b.personId) ||
        compareText(a.id, b.id),
    );

const staffWorkload = (
  world: FootballWorld,
  viewer: PackageFViewer,
  personId: EntityId,
): PackageFStaffWorkloadView | null => {
  const profile = world.development.teachingProfiles.find(
    (candidate) => candidate.personId === personId,
  );
  if (profile === undefined) return null;
  const currentWindows = world.development.opportunityWindows.filter(
    (window) =>
      window.organizationId === viewer.organizationId &&
      window.fromDate <= world.simDate &&
      world.simDate < window.toDate,
  );
  const overlapsCurrentWindow = (windowId: RecordId): boolean => {
    const window = world.development.opportunityWindows.find(
      (candidate) => candidate.id === windowId,
    );
    if (window === undefined) return false;
    return currentWindows.some(
      (current) =>
        current.fromDate < window.toDate && window.fromDate < current.toDate,
    );
  };
  const committedUnits = world.development.opportunityAllocations
    .filter(
      (allocation) =>
        allocation.organizationId === viewer.organizationId &&
        allocation.teacherPersonId === personId &&
        overlapsCurrentWindow(allocation.windowId),
    )
    .reduce((total, allocation) => total + allocation.units, 0);
  return {
    capacityUnits: profile.bandwidthUnits,
    committedUnits,
    remainingUnits: Math.max(0, profile.bandwidthUnits - committedUnits),
    responsibilityKeys: [
      ...new Set(profile.expertise.map((item) => item.responsibilityKey)),
    ].sort(compareText),
  };
};

export const buildPackageFStaffRoom = (
  world: FootballWorld,
  viewer: PackageFViewer,
): PackageFStaffRoomView => {
  const meta = packageFReadMeta(world, viewer);
  const roles = currentRoles(world, viewer);
  const people = [...new Set(roles.map((role) => role.personId))];
  const beliefs = visibleOwnBeliefs(world, viewer);
  const peopleViews = people
    .map((personId): PackageFStaffPersonView => ({
      personId,
      name: publicEntityName(world, personId),
      active:
        world.people.persons.find((person) => person.entityId === personId)
          ?.active ?? false,
      currentRoles: roles
        .filter((role) => role.personId === personId)
        .map((role) => roleView(world, role)),
      roleHistory: world.people.roleEpisodes
        .filter(
          (role) =>
            role.personId === personId && role.startDate <= world.simDate,
        )
        .slice()
        .sort(
          (a, b) =>
            compareText(a.startDate, b.startDate) || compareText(a.id, b.id),
        )
        .map((role) => roleView(world, role)),
      currentRights: DECISION_CATEGORIES.map((category) => ({
        category,
        rights: effectiveRightsAt(
          world,
          viewer.organizationId,
          personId,
          category,
          world.simDate,
        ).rights,
      })).filter((entry) => entry.rights.length > 0),
      responsibilities: DECISION_CATEGORIES.map((category) => ({
        category,
        directRights: activeRightsAt(
          world,
          viewer.organizationId,
          personId,
          category,
          world.simDate,
        ).rights,
        delegatedRights: delegatedRightsAt(
          world,
          viewer.organizationId,
          personId,
          category,
          world.simDate,
        ).rights,
      })).filter(
        (entry) =>
          entry.directRights.length > 0 || entry.delegatedRights.length > 0,
      ),
      workload: staffWorkload(world, viewer, personId),
      visibleBeliefs: beliefs
        .filter(
          (belief) =>
            belief.authorPersonId === personId ||
            (belief.subject.kind === 'entity' &&
              belief.subject.id === personId),
        )
        .map((belief) => beliefView(world, belief))
        .sort(
          (a, b) =>
            compareText(a.formedAt, b.formedAt) ||
            compareText(a.beliefId, b.beliefId),
        ),
    }))
    .sort(
      (a, b) =>
        compareText(a.name, b.name) || compareText(a.personId, b.personId),
    );

  const allowed = new Set<string>([viewer.organizationId, ...people]);
  const relationships = world.relationships.edges
    .filter(
      (edge) =>
        allowed.has(edge.partyA.entityId) && allowed.has(edge.partyB.entityId),
    )
    .map((edge): PackageFRelationshipView => ({
      id: edge.id,
      partyA: edge.partyA,
      partyB: edge.partyB,
      dimensions: {
        trust: edge.trust,
        professionalRespect: edge.professionalRespect,
        familiarity: edge.familiarity,
        alignment: edge.alignment,
        access: edge.access,
        tension: edge.tension,
      },
      createdAt: edge.createdAt,
      revision: edge.revision,
    }))
    .sort((a, b) => compareText(a.id, b.id));

  return { meta, people: peopleViews, relationships };
};

export const buildPackageFOrganizationMap = (
  world: FootballWorld,
  viewer: PackageFViewer,
): PackageFOrganizationMapView => {
  const meta = packageFReadMeta(world, viewer);
  const roles = currentRoles(world, viewer);
  const personIds = [...new Set(roles.map((role) => role.personId))].sort(
    compareText,
  );
  return {
    meta,
    categories: DECISION_CATEGORIES.map((category) => ({
      category,
      people: personIds.map((personId) => ({
        personId,
        personName: publicEntityName(world, personId),
        roleTitles: roles
          .filter((role) => role.personId === personId)
          .map((role) => role.title)
          .sort(compareText),
        rights: effectiveRightsAt(
          world,
          viewer.organizationId,
          personId,
          category,
          world.simDate,
        ).rights,
      })),
    })),
  };
};

export const buildPackageFStaffHistory = (
  world: FootballWorld,
  viewer: PackageFViewer,
): PackageFStaffHistoryView => {
  const meta = packageFReadMeta(world, viewer);
  const ownRoles = world.people.roleEpisodes
    .filter(
      (role) =>
        role.organizationId === viewer.organizationId &&
        role.startDate <= world.simDate,
    )
    .slice()
    .sort(
      (a, b) =>
        compareText(a.startDate, b.startDate) || compareText(a.id, b.id),
    );
  const rolesByPerson = new Map<EntityId, RoleEpisode[]>();
  for (const role of ownRoles)
    rolesByPerson.set(role.personId, [
      ...(rolesByPerson.get(role.personId) ?? []),
      role,
    ]);
  const destinations = world.people.roleEpisodes
    .filter((role) => {
      if (
        role.organizationId === viewer.organizationId ||
        role.startDate > world.simDate
      )
        return false;
      const own = rolesByPerson.get(role.personId) ?? [];
      return own.some(
        (episode) =>
          episode.endDate !== null && role.startDate > episode.endDate,
      );
    })
    .slice()
    .sort(
      (a, b) =>
        compareText(a.startDate, b.startDate) || compareText(a.id, b.id),
    );
  return {
    meta,
    roleEpisodes: ownRoles.map((role) => roleView(world, role)),
    authorityGrants: world.authority.grants
      .filter(
        (grant) =>
          grant.organizationId === viewer.organizationId &&
          grant.effectiveFrom <= world.simDate,
      )
      .slice()
      .sort(
        (a, b) =>
          compareText(a.effectiveFrom, b.effectiveFrom) ||
          compareText(a.id, b.id),
      ),
    careerDestinations: destinations.map((role) => roleView(world, role)),
  };
};
