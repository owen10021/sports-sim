import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(process.cwd(), 'apps', 'mobile');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('Team workspace continuity and exception-driven boards', () => {
  it('keeps the Team shell visually stable across the four Team tabs', () => {
    const rosterHeader = read('src/team/RosterHeader.tsx');
    const depth = read('app/(tabs)/team/depth.tsx');
    const health = read('app/(tabs)/team/health.tsx');
    const development = read('app/(tabs)/team/development.tsx');
    const layout = read('app/(tabs)/team/_layout.tsx');

    expect(rosterHeader).toContain('TeamShellHeader');
    for (const source of [depth, health, development]) {
      expect(source).toContain('TeamShellHeader');
      expect(source).not.toContain('WorkspaceHeader');
      expect(source).not.toContain('WORKSPACE');
    }
    expect(layout).toContain("animation: 'none'");
  });

  it('never leaks synthetic fixture names or raw role keys on Team boards', () => {
    for (const path of [
      'app/(tabs)/team/depth.tsx',
      'app/(tabs)/team/health.tsx',
      'app/(tabs)/team/development.tsx',
    ]) {
      const source = read(path);
      expect(source).toContain('footballDisplayName(profile.snapshot.name)');
      expect(source).toContain('roleLabel(profile.snapshot.primaryRole)');
    }
  });

  it('collapses an unset depth chart instead of repeating undesignated rows', () => {
    const depth = read('app/(tabs)/team/depth.tsx');
    expect(depth).toContain('designatedProfiles');
    expect(depth).toContain('Depth chart not set yet.');
    expect(depth).not.toContain('No current designation');
    expect(depth).not.toContain('Undesignated');
  });

  it('makes Health exception-driven instead of printing healthy-player filler', () => {
    const health = read('app/(tabs)/team/health.tsx');
    expect(health).toContain('concerns');
    expect(health).toContain('No active medical concerns.');
    expect(health).not.toContain('No named concern');
    expect(health).not.toContain('No current recommendation');
    expect(health).not.toContain('No recorded clearance');
    expect(health).not.toContain('No resolved-game usage');
  });

  it('makes Development exception-driven and removes database-empty rows', () => {
    const development = read('app/(tabs)/team/development.tsx');
    expect(development).toContain('developmentUpdates');
    expect(development).toContain('No development updates yet.');
    expect(development).not.toContain('No observed development evidence yet');
    expect(development).not.toContain('No recorded allocation');
    expect(development).not.toContain('No recorded assignment');
    expect(development).not.toContain('No current objective');
  });

  it('labels Development zeroes as players with updates, not total roster size', () => {
    const development = read('app/(tabs)/team/development.tsx');
    expect(development).toContain('players with updates');
    expect(development).not.toContain('players · {observations} observations');
  });
});
