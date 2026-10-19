import {
  effectiveRightsAt,
  type DecisionCategory,
  type DecisionRight,
} from './authority';
import type { EntityId } from './ids';
import { holdsRoleAt } from './people';
import type { FootballWorld } from './world';

/**
 * Shared types for the Package F read models. Every Package F read model is a PURE function
 * of `(world, viewer, ...)`: it never mutates, resolves, draws RNG, or reads another club's
 * private state, and it exposes structured facts rather than hidden truth.
 */

/** The club and person a read model is built for. */
export interface PackageFViewer {
  readonly organizationId: EntityId;
  readonly actorPersonId: EntityId;
}

export interface PackageFReadMeta {
  readonly asOf: string;
  readonly worldRevision: number;
  readonly organizationId: EntityId;
  readonly actorPersonId: EntityId;
  /** The date the viewer's organization knowledge is current to. */
  readonly knowledgeAsOf: string;
}

export class PackageFViewError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PackageFViewError';
  }
}

/** Fails closed unless the viewer holds an active role in the organization today. */
export const assertPackageFViewer = (
  world: Pick<FootballWorld, 'people' | 'simDate'>,
  viewer: PackageFViewer,
): void => {
  if (
    !holdsRoleAt(
      world.people,
      viewer.organizationId,
      viewer.actorPersonId,
      world.simDate,
    )
  )
    throw new PackageFViewError(
      'viewer does not hold an active role in the organization',
    );
};

export const packageFReadMeta = (
  world: FootballWorld,
  viewer: PackageFViewer,
): PackageFReadMeta => {
  assertPackageFViewer(world, viewer);
  return {
    asOf: world.simDate,
    worldRevision: Number(world.revision),
    organizationId: viewer.organizationId,
    actorPersonId: viewer.actorPersonId,
    knowledgeAsOf: world.simDate,
  };
};

/**
 * One thing the viewer might do from a surface, with the authority it needs. The UI shows it
 * disabled (never silently omitted) when the viewer lacks the right, and the kernel still
 * re-checks authority when a command is actually submitted.
 */
export interface PackageFAction {
  readonly id: string;
  readonly category: DecisionCategory;
  readonly requiredRight: DecisionRight;
  readonly enabled: boolean;
  readonly disabledReason: 'missing_right' | null;
}

export const packageFAction = (
  world: Pick<FootballWorld, 'people' | 'authority' | 'simDate'>,
  viewer: PackageFViewer,
  id: string,
  category: DecisionCategory,
  requiredRight: DecisionRight,
): PackageFAction => {
  const held = effectiveRightsAt(
    world,
    viewer.organizationId,
    viewer.actorPersonId,
    category,
    world.simDate,
  ).rights;
  const enabled = held.includes(requiredRight);
  return {
    id,
    category,
    requiredRight,
    enabled,
    disabledReason: enabled ? null : 'missing_right',
  };
};

export const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

/**
 * The public registry name of an entity. Names are public league facts; a view carries ids
 * plus this name so the UI never has to show a raw identifier.
 */
export const publicEntityName = (
  world: Pick<FootballWorld, 'entities'>,
  id: EntityId,
): string => {
  const entity = world.entities.find((e) => e.id === id);
  return entity === undefined ? 'Unknown' : entity.name;
};
