import { describe, expect, it } from 'vitest';
import {
  PackageFViewError,
  buildOrganizationDirectory,
  entityId,
  type PackageFViewer,
} from '../src/index';
import { NF, SP, eWorld } from './support/packageEHarness';

const NF_VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};

describe('buildOrganizationDirectory', () => {
  it('lists every organization by its public registry name, in stable id order', () => {
    const world = eWorld();
    const directory = buildOrganizationDirectory(world, NF_VIEWER);
    const ids = directory.organizations.map((o) => o.organizationId);
    expect(ids).toEqual([...ids].sort());
    expect(ids).toContain(NF.org);
    expect(ids).toContain(SP.org);
    const northfield = directory.organizations.find(
      (o) => o.organizationId === NF.org,
    )!;
    const registryName = world.entities.find((e) => e.id === NF.org)!.name;
    expect(northfield.name).toBe(registryName);
  });

  it('marks exactly the viewer’s own club', () => {
    const directory = buildOrganizationDirectory(eWorld(), NF_VIEWER);
    expect(
      directory.organizations.filter((o) => o.own).map((o) => o.organizationId),
    ).toEqual([NF.org]);
  });

  it('only organizations: people, venues and other entities are not listed', () => {
    const world = eWorld();
    const directory = buildOrganizationDirectory(world, NF_VIEWER);
    const orgIds = new Set(
      world.entities.filter((e) => e.kind === 'organization').map((e) => e.id),
    );
    expect(directory.organizations.length).toBe(orgIds.size);
    directory.organizations.forEach((o) =>
      expect(orgIds.has(o.organizationId)).toBe(true),
    );
  });

  it('exposes nothing beyond id, name and ownership', () => {
    const directory = buildOrganizationDirectory(eWorld(), NF_VIEWER);
    directory.organizations.forEach((o) =>
      expect(Object.keys(o).sort()).toEqual(['name', 'organizationId', 'own']),
    );
  });

  it('fails closed for a viewer who holds no role in their organization', () => {
    expect(() =>
      buildOrganizationDirectory(eWorld(), {
        organizationId: NF.org,
        actorPersonId: entityId('person-nobody'),
      }),
    ).toThrow(PackageFViewError);
  });

  it('is pure: the world is unchanged', () => {
    const world = eWorld();
    const before = JSON.stringify(world.entities);
    buildOrganizationDirectory(world, NF_VIEWER);
    expect(JSON.stringify(world.entities)).toBe(before);
  });
});
