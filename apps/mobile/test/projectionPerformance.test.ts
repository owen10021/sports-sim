import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildCommandCenterView,
  buildPackageFPlayerProfile,
  buildPackageFRosterView,
  createWorld,
  fingerprintWorld,
  worldId,
  type PackageFViewer,
} from '@sport-sim/sim-core';
import { describe, expect, it } from 'vitest';
import {
  measureProjection,
  summarizeProjectionSamples,
} from '../src/performance/projectionMetrics';
import {
  PACKAGE_F_CAREER_RULESET,
  PACKAGE_F_CAREER_SEED,
  PACKAGE_F_PLAYABLE_FRANCHISES,
} from '../src/product/productCareerConfig';

const world = () =>
  createWorld(PACKAGE_F_CAREER_SEED, PACKAGE_F_CAREER_RULESET, {
    newWorldId: () => worldId('world-package-f-projection-perf'),
  });

const viewer = (): PackageFViewer => ({
  organizationId: PACKAGE_F_PLAYABLE_FRANCHISES[0]!.organizationId,
  actorPersonId: PACKAGE_F_PLAYABLE_FRANCHISES[0]!.gmPersonId,
});

describe('Package F projection metrics', () => {
  it('measures without changing or replacing the projection result', () => {
    const ticks = [10, 12.5];
    const value = { stable: true } as const;
    const measured = measureProjection(
      'unit',
      () => value,
      () => ticks.shift()!,
    );
    expect(measured).toEqual({ name: 'unit', durationMs: 2.5, result: value });
    expect(measured.result).toBe(value);
  });

  it('calculates deterministic median and p95 from samples', () => {
    expect(summarizeProjectionSamples([9, 1, 5, 3, 7])).toEqual({
      sampleCount: 5,
      medianMs: 5,
      p95Ms: 9,
    });
  });

  it('keeps representative warm local projections inside the Package F budget', () => {
    const accepted = world();
    const asViewer = viewer();
    const before = fingerprintWorld(accepted);
    const roster = buildPackageFRosterView(
      accepted,
      asViewer,
      PACKAGE_F_CAREER_RULESET,
    );
    const playerId = roster.rows[0]!.playerId;

    // One warm-up pass keeps module/JIT startup out of the product projection budget.
    buildCommandCenterView(accepted, asViewer, PACKAGE_F_CAREER_RULESET);
    buildPackageFRosterView(accepted, asViewer, PACKAGE_F_CAREER_RULESET);
    buildPackageFPlayerProfile(
      accepted,
      asViewer,
      playerId,
      { entry: 'roster' },
      PACKAGE_F_CAREER_RULESET,
    );

    const run = (project: () => unknown) =>
      Array.from(
        { length: 31 },
        () => measureProjection('stress', project).durationMs,
      );
    const summaries = [
      summarizeProjectionSamples(
        run(() =>
          buildCommandCenterView(accepted, asViewer, PACKAGE_F_CAREER_RULESET),
        ),
      ),
      summarizeProjectionSamples(
        run(() =>
          buildPackageFRosterView(accepted, asViewer, PACKAGE_F_CAREER_RULESET),
        ),
      ),
      summarizeProjectionSamples(
        run(() =>
          buildPackageFPlayerProfile(
            accepted,
            asViewer,
            playerId,
            { entry: 'roster' },
            PACKAGE_F_CAREER_RULESET,
          ),
        ),
      ),
    ];

    for (const summary of summaries) {
      expect(summary.medianMs).toBeLessThan(25);
      expect(summary.p95Ms).toBeLessThan(75);
    }
    expect(fingerprintWorld(accepted)).toBe(before);
  });

  it('virtualizes unbounded repeated lists and leaves explicitly bounded lists bounded', () => {
    const mobile = join(process.cwd(), 'apps', 'mobile');
    const draft = readFileSync(
      join(mobile, 'app', '(tabs)', 'front-office', 'draft.tsx'),
      'utf8',
    );
    const contracts = readFileSync(
      join(mobile, 'app', '(tabs)', 'front-office', 'contracts.tsx'),
      'utf8',
    );
    const freeAgency = readFileSync(
      join(mobile, 'app', '(tabs)', 'front-office', 'free-agency.tsx'),
      'utf8',
    );
    const scouting = readFileSync(
      join(mobile, 'app', '(tabs)', 'front-office', 'scouting.tsx'),
      'utf8',
    );

    expect(draft).toMatch(/FlatList|SectionList/);
    expect(contracts).toContain('FlatList');
    expect(freeAgency).toContain('.slice(0, 40)');
    expect(scouting).toContain('.slice(0, 20)');
  });
});
