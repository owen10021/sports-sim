import { describe, expect, it } from 'vitest';
import {
  buildPackageFOrganizationMap,
  buildPackageFStaffHistory,
  buildPackageFStaffRoom,
  entityId,
  recordId,
  type FootballWorld,
  type PackageFViewer,
} from '../src/index';
import { NF, SP, newPackageCKernel } from './support/packageCHarness';
import { COACH, dWorld } from './support/packageDHarness';

const VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};

const withPastRole = (world: FootballWorld): FootballWorld => ({
  ...world,
  people: {
    ...world.people,
    roleEpisodes: [
      ...world.people.roleEpisodes,
      {
        id: recordId('role-history-nf-scout-oc'),
        personId: NF.scout,
        organizationId: NF.org,
        role: 'offensive_coordinator',
        title: 'Offensive coordinator',
        startDate: '2025-01-01',
        endDate: '2026-01-31',
      },
    ],
  },
});

describe('Package F staff and authority projections', () => {
  it('shows only current roles in the room while preserving ended roles in immutable history', () => {
    const world = withPastRole(newPackageCKernel().world);
    const room = buildPackageFStaffRoom(world, VIEWER);
    const history = buildPackageFStaffHistory(world, VIEWER);
    expect(room.people.some((person) => person.personId === NF.scout)).toBe(
      true,
    );
    expect(
      room.people
        .flatMap((person) => person.currentRoles)
        .some((role) => role.id === 'role-history-nf-scout-oc'),
    ).toBe(false);
    expect(
      history.roleEpisodes.some(
        (role) => role.id === 'role-history-nf-scout-oc',
      ),
    ).toBe(true);
  });

  it('removes expired/revoked authority from the current organization map without rewriting history', () => {
    const base = newPackageCKernel().world;
    const target = base.authority.grants.find(
      (grant) =>
        grant.organizationId === NF.org &&
        grant.personId === NF.gm &&
        grant.category === 'acquisition',
    )!;
    const world: FootballWorld = {
      ...base,
      authority: {
        ...base.authority,
        grants: base.authority.grants.map((grant) =>
          grant.id === target.id
            ? { ...grant, effectiveUntil: '2027-02-14' }
            : grant,
        ),
      },
    };
    const map = buildPackageFOrganizationMap(world, VIEWER);
    const acquisition = map.categories.find(
      (item) => item.category === 'acquisition',
    )!;
    expect(
      acquisition.people.find((person) => person.personId === NF.gm)?.rights ??
        [],
    ).toEqual([]);
    expect(
      buildPackageFStaffHistory(world, VIEWER).authorityGrants.some(
        (grant) => grant.id === target.id,
      ),
    ).toBe(true);
  });

  it('keeps relationship dimensions separate and never creates an aggregate relationship score', () => {
    const base = newPackageCKernel().world;
    const world: FootballWorld = {
      ...base,
      relationships: {
        ...base.relationships,
        edges: [
          ...base.relationships.edges,
          {
            id: recordId('relationship-nf-gm-scout'),
            partyA: { kind: 'person', entityId: entityId(NF.gm) },
            partyB: { kind: 'person', entityId: entityId(NF.scout) },
            trust: 'high',
            professionalRespect: 'very_high',
            familiarity: 'moderate',
            alignment: 'low',
            access: 'high',
            tension: 'moderate',
            createdAt: '2026-09-01',
            revision: 1,
          },
        ],
      },
    };
    const room = buildPackageFStaffRoom(world, VIEWER);
    const relationship = room.relationships.find(
      (edge) => edge.id === 'relationship-nf-gm-scout',
    )!;
    expect(relationship.dimensions).toEqual({
      trust: 'high',
      professionalRespect: 'very_high',
      familiarity: 'moderate',
      alignment: 'low',
      access: 'high',
      tension: 'moderate',
    });
    expect(JSON.stringify(relationship)).not.toMatch(
      /score|overall|composite/i,
    );
  });

  it('never includes another organization current staff or private beliefs in the staff room', () => {
    const base = newPackageCKernel().world;
    const world: FootballWorld = {
      ...base,
      information: {
        ...base.information,
        beliefs: [
          ...base.information.beliefs,
          {
            id: recordId('belief-rival-private-staff'),
            organizationId: SP.org,
            authorPersonId: SP.gm,
            subject: { kind: 'entity', id: entityId(SP.org) },
            assessmentType: 'private_staff_plan',
            assessment: { secret: 'RIVAL-SECRET-STAFF' },
            confidence: 'high',
            evidenceClaimIds: [],
            formedAt: base.simDate,
            supersedesBeliefId: null,
          },
        ],
      },
    };
    expect(JSON.stringify(buildPackageFStaffRoom(world, VIEWER))).not.toContain(
      'RIVAL-SECRET-STAFF',
    );
  });

  it('exposes modeled teaching workload/capacity and responsibility sources without a coach score', () => {
    const base = dWorld();
    const windowId = recordId('window-staff-room-current');
    const world: FootballWorld = {
      ...base,
      development: {
        ...base.development,
        opportunityWindows: [
          ...base.development.opportunityWindows,
          {
            id: windowId,
            organizationId: NF.org,
            phaseKey: 'staff_room_test',
            fromDate: base.simDate,
            toDate: '2027-02-22',
            pools: [],
            status: 'open',
          },
        ],
        opportunityAllocations: [
          ...base.development.opportunityAllocations,
          {
            id: recordId('allocation-staff-room-current'),
            windowId,
            organizationId: NF.org,
            playerId: entityId('player-nf-01'),
            resourceKey: 'development_reps',
            scopeKey: 'running_back',
            units: 30,
            teacherPersonId: COACH,
            responsibilityKeys: ['run_reads'],
            basisPlanIds: [],
            sourceProposalId: recordId('proposal-staff-room-current'),
            committedAt: base.simDate,
          },
        ],
      },
    };
    const coach = buildPackageFStaffRoom(world, VIEWER).people.find(
      (person) => person.personId === COACH,
    )!;
    expect(coach.workload).toEqual({
      capacityUnits: 80,
      committedUnits: 30,
      remainingUnits: 50,
      responsibilityKeys: ['run_reads'],
    });
    expect(
      coach.responsibilities.find(
        (responsibility) => responsibility.category === 'workload_usage',
      )?.directRights.length,
    ).toBeGreaterThan(0);
    expect(JSON.stringify(coach)).not.toMatch(/teachingBp|coachScore|overall/i);
  });

  it('treats career destinations as jobs after an organization departure, not prior employers', () => {
    const base = newPackageCKernel().world;
    const world: FootballWorld = {
      ...base,
      people: {
        ...base.people,
        roleEpisodes: [
          ...base.people.roleEpisodes.map((role) =>
            role.personId === NF.scout && role.organizationId === NF.org
              ? { ...role, endDate: '2026-12-31' }
              : role,
          ),
          {
            id: recordId('role-scout-prior-rival'),
            personId: NF.scout,
            organizationId: SP.org,
            role: 'scout',
            title: 'Area scout',
            startDate: '2020-01-01',
            endDate: '2021-12-31',
          },
          {
            id: recordId('role-scout-later-rival'),
            personId: NF.scout,
            organizationId: SP.org,
            role: 'personnel_executive',
            title: 'Personnel executive',
            startDate: '2027-01-15',
            endDate: null,
          },
        ],
      },
    };
    expect(
      buildPackageFStaffHistory(world, VIEWER).careerDestinations.map(
        (role) => role.id,
      ),
    ).toEqual(['role-scout-later-rival']);
  });
});
