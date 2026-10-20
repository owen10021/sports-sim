import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createWorld,
  holdsRoleAt,
  rulesetRefOf,
  SYNTHETIC_PACKAGE_E_RULESET,
  worldId,
} from '@sport-sim/sim-core';
import {
  PACKAGE_F_CAREER_RULESET,
  PACKAGE_F_CAREER_SEED,
  PACKAGE_F_PLAYABLE_FRANCHISES,
  PACKAGE_F_PRODUCT_DATABASE,
} from '../src/product/productCareerConfig';

describe('Package F product career configuration', () => {
  it('uses a product database namespace separate from the accepted diagnostics database', () => {
    expect(PACKAGE_F_PRODUCT_DATABASE).toBe('sport-sim-product.db');
    expect(PACKAGE_F_PRODUCT_DATABASE).not.toBe('sport-sim.db');
  });

  it('exposes exactly the two Package E football-complete acceptance franchises', () => {
    expect(PACKAGE_F_PLAYABLE_FRANCHISES).toEqual([
      {
        organizationId: 'org-northfield',
        gmPersonId: 'person-nf-gm',
        displayName: 'Northfield Ironmen',
        abbreviation: 'NFD',
        colors: { primary: '#E3B93C', secondary: '#6B8F71' },
      },
      {
        organizationId: 'org-southport',
        gmPersonId: 'person-sp-gm',
        displayName: 'Southport Gulls',
        abbreviation: 'SPT',
        colors: { primary: '#6FB3F2', secondary: '#A9C6DF' },
      },
    ]);
  });

  it('maps every playable franchise to an active seeded general-manager role', () => {
    const world = createWorld(PACKAGE_F_CAREER_SEED, PACKAGE_F_CAREER_RULESET, {
      newWorldId: () => worldId('world-package-f-config-test'),
    });

    for (const franchise of PACKAGE_F_PLAYABLE_FRANCHISES) {
      expect(
        holdsRoleAt(
          world.people,
          franchise.organizationId,
          franchise.gmPersonId,
          world.simDate,
        ),
      ).toBe(true);
      expect(
        world.people.roleEpisodes.some(
          (episode) =>
            episode.organizationId === franchise.organizationId &&
            episode.personId === franchise.gmPersonId &&
            episode.role === 'general_manager' &&
            episode.startDate <= world.simDate &&
            (episode.endDate === null || world.simDate <= episode.endDate),
        ),
      ).toBe(true);
    }
  });

  it('pins the normal product career to the Package E seed/ruleset contract', () => {
    expect(PACKAGE_F_CAREER_RULESET).toBe(SYNTHETIC_PACKAGE_E_RULESET);
    expect(PACKAGE_F_CAREER_SEED.ruleset).toEqual(
      rulesetRefOf(SYNTHETIC_PACKAGE_E_RULESET),
    );
    expect(PACKAGE_F_CAREER_SEED.seedId).toBe('synthetic-package-e-world');
  });

  it('does not expose CareerLifecycle or its raw kernel through the normal React context', () => {
    // Task 3 replaced the diagnostic CareerProvider with ProductProvider; the same boundary
    // now applies to it, and the legacy provider must not come back as a second owner.
    expect(
      existsSync(
        join(__dirname, '..', 'src', 'lifecycle', 'CareerProvider.tsx'),
      ),
    ).toBe(false);
    const provider = readFileSync(
      join(__dirname, '..', 'src', 'product', 'ProductProvider.tsx'),
      'utf8',
    );
    const api = /export interface ProductApi \{([\s\S]*?)\n\}/.exec(provider);
    expect(api).not.toBeNull();
    expect(api![1]).not.toMatch(/\b(lifecycle|kernel|world)\b\s*[?:(]/i);
    expect(provider).not.toMatch(/readonly\s+lifecycle\s*:/);
    expect(provider).not.toMatch(/\bFootballWorld\b|\bWorldKernel\b/);
    expect(provider).not.toMatch(/\.kernel\b/);
  });
});
