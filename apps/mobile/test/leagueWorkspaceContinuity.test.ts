import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(process.cwd(), 'apps', 'mobile');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

const PRIMARY_ROUTES = [
  'app/(tabs)/league/index.tsx',
  'app/(tabs)/league/standings.tsx',
  'app/(tabs)/league/schedule.tsx',
  'app/(tabs)/league/scores.tsx',
  'app/(tabs)/league/teams.tsx',
  'app/(tabs)/league/leaders.tsx',
] as const;

describe('League workspace continuity', () => {
  it('keeps the League shell stable across primary League destinations', () => {
    for (const path of PRIMARY_ROUTES) {
      const source = read(path);
      expect(source).toContain('LeagueShellHeader');
      expect(source).not.toContain('WorkspaceHeader');
      expect(source).not.toContain('WorkspacePanel');
      expect(source).not.toContain('WORKSPACE · LEAGUE');
    }
  });

  it('disables route animation inside League just like Team', () => {
    const layout = read('app/(tabs)/league/_layout.tsx');
    expect(layout).toContain("animation: 'none'");
  });

  it('keeps only five primary League tabs visible and moves the rest behind More', () => {
    const nav = read('src/league/LeagueAreaNav.tsx');
    expect(nav).toContain('PRIMARY_AREAS');
    expect(nav).toContain('SECONDARY_AREAS');
    expect(nav).toContain("{ label: 'Teams'");
    expect(nav).toContain("{ label: 'More'");
    expect(nav).toContain("{ label: 'Leaders'");
    expect(nav).not.toContain('<ScrollView');
  });

  it('formats fixture dates for people instead of exposing ISO dates', () => {
    const schedule = read('app/(tabs)/league/schedule.tsx');
    expect(schedule).toContain("formatSimDate(fixture.fixtureDate, 'short')");
    expect(schedule).not.toContain('{fixture.fixtureDate}');
  });

  it('uses compact empty states for preseason Scores and Leaders', () => {
    const scores = read('app/(tabs)/league/scores.tsx');
    const leaders = read('app/(tabs)/league/leaders.tsx');
    expect(scores).toContain('No finals yet.');
    expect(scores).not.toContain('Recent results');
    expect(scores).not.toContain('FINALS');
    expect(leaders).not.toContain('TABLES');
    expect(leaders).not.toContain('unavailable right now');
  });
});
