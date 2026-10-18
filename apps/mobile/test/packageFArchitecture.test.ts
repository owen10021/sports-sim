import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkRouteSource,
  parseImports,
  type BoundaryViolation,
} from './support/routeBoundary';

const APP_DIR = join(__dirname, '..', 'app');

const routeFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory()
      ? routeFiles(full)
      : /\.(ts|tsx)$/.test(entry)
        ? [full]
        : [];
  });

describe('route boundary checker (proves the rule can fail)', () => {
  const rules = (source: string, file = 'x.tsx') =>
    checkRouteSource(file, source).map((v) => v.rule);

  it('parses default, named, namespace, type and side-effect imports', () => {
    const refs = parseImports(
      `import A, { b as c, type D } from './a';\nimport * as N from "./n";\nimport './side';\nimport type { E } from './e';`,
    );
    expect(refs.map((r) => r.specifier)).toEqual([
      './a',
      './n',
      './side',
      './e',
    ]);
    expect(refs[0]!.names).toEqual(['A', 'b', 'D']);
  });

  it('rejects direct authority and truth access', () => {
    expect(
      rules(`import { WorldKernel } from '@sport-sim/sim-core';`),
    ).toContain('no-authority-name');
    expect(
      rules(`import type { FootballWorld } from '@sport-sim/sim-core';`),
    ).toContain('no-authority-name');
    expect(
      rules(`import { loadCareer } from '@sport-sim/sim-core';`),
    ).toContain('no-authority-name');
    expect(
      rules(`import { x } from '@sport-sim/sim-core/src/kernel';`),
    ).toContain('no-deep-sim-core');
    expect(
      rules(
        `import { x } from '../../packages/sim-core/src/latentDevelopment';`,
      ),
    ).toContain('no-hidden-truth-module');
    expect(
      rules(`import { latentTalent } from '@sport-sim/sim-core';`),
    ).toContain('no-hidden-truth-name');
    expect(
      rules(`import { healingRate } from '@sport-sim/sim-core';`),
    ).toContain('no-hidden-truth-name');
    expect(
      rules(
        `import { CareerLifecycle } from '../src/lifecycle/careerLifecycle';`,
      ),
    ).toContain('no-authority-module');
    expect(
      rules(`import { ProductSession } from '../src/product/ProductSession';`),
    ).toContain('no-authority-module');
    expect(
      rules(
        `import { SqliteCareerStore } from '../src/persistence/sqliteCareerStore';`,
      ),
    ).toContain('no-persistence');
  });

  it('rejects kernel reach-through and construction', () => {
    expect(rules(`const w = product.lifecycle.kernel.world;`)).toContain(
      'no-kernel-access',
    );
    expect(rules(`const k = life?.kernel;`)).toContain('no-kernel-access');
    expect(rules(`const h = thing.kernel!.chainHead;`)).toContain(
      'no-kernel-access',
    );
    // A result field that is merely named `kernel` is not the WorldKernel.
    expect(rules(`const line = golden?.kernel ?? goldenError;`)).toEqual([]);
    expect(rules(`kernel.execute(envelope);`)).toContain('no-kernel-mutation');
    expect(rules(`const k = new WorldKernel();`)).toContain(
      'no-authority-construction',
    );
  });

  it('allows the product API and ignores forbidden words in comments', () => {
    expect(
      rules(
        `// WorldKernel is not used here\nimport { useProduct } from '../src/product/ProductProvider';`,
      ),
    ).toEqual([]);
    expect(
      rules(
        `import { useRouter } from 'expo-router';\nimport { Button } from '../src/ui';`,
      ),
    ).toEqual([]);
  });

  it('allows persistence only in the developer diagnostics route', () => {
    const source = `import { runSqliteContractOnDevice } from '../src/persistence/runtimeContract';`;
    expect(rules(source, 'diagnostics.tsx')).toEqual([]);
    expect(rules(source, 'index.tsx')).toContain('no-persistence');
  });
});

describe('Package F route files obey the product boundary', () => {
  const files = routeFiles(APP_DIR);

  it('finds the real route files', () => {
    expect(files.length).toBeGreaterThanOrEqual(3);
  });

  it('no route imports authority, hidden-truth, persistence or kernel access', () => {
    const violations: BoundaryViolation[] = files.flatMap((file) =>
      checkRouteSource(
        relative(APP_DIR, file).replace(/\\/g, '/'),
        readFileSync(file, 'utf8'),
      ),
    );
    expect(violations).toEqual([]);
  });

  it('the root layout mounts the product provider, not the legacy career provider', () => {
    const layout = readFileSync(join(APP_DIR, '_layout.tsx'), 'utf8');
    expect(layout).toContain('ProductProvider');
    expect(layout).not.toContain('CareerProvider');
  });
});
