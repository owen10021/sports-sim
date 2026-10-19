import type { EntityId } from './ids';
import type { FootballWorld } from './world';
import {
  assertPackageFViewer,
  compareText,
  type PackageFViewer,
} from './packageFCommon';

/**
 * Who the organizations are, by their public registry names. Package F views carry
 * organization ids; the UI resolves them to names through this directory. Names are public
 * league facts, so this exposes only id, name and whether the club is the viewer's own.
 */
export interface OrganizationDirectoryEntry {
  readonly organizationId: EntityId;
  readonly name: string;
  readonly own: boolean;
}

export interface PackageFOrganizationDirectory {
  readonly organizations: readonly OrganizationDirectoryEntry[];
}

export const buildOrganizationDirectory = (
  world: FootballWorld,
  viewer: PackageFViewer,
): PackageFOrganizationDirectory => {
  assertPackageFViewer(world, viewer);
  return {
    organizations: world.entities
      .filter((e) => e.kind === 'organization')
      .map((e) => ({
        organizationId: e.id,
        name: e.name,
        own: e.id === viewer.organizationId,
      }))
      .sort((a, b) => compareText(a.organizationId, b.organizationId)),
  };
};
