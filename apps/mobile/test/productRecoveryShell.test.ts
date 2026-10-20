import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const APP = join(MOBILE, 'app');
const read = (path: string) => readFileSync(path, 'utf8');

describe('Recovery R1 permanent shell', () => {
  const layout = read(join(APP, '(tabs)', '_layout.tsx'));

  it('shows exactly Today, Team, League, Career in that order', () => {
    const visible = [
      ...layout.matchAll(
        /<Tabs\.Screen\s+name="([^"]+)"[\s\S]*?title:\s*'([^']+)'[\s\S]*?\/>/g,
      ),
    ]
      .filter((m) => !m[0].includes('href: null'))
      .map((m) => [m[1], m[2]]);
    expect(visible).toEqual([
      ['today', 'Today'],
      ['team', 'Team'],
      ['league', 'League'],
      ['career', 'Career'],
    ]);
  });

  it('keeps Front Office routable but hides it from the tab bar', () => {
    expect(layout).toMatch(/name="front-office"[\s\S]*?href:\s*null/);
    expect(read(join(APP, '(tabs)', 'front-office', 'index.tsx'))).toBeTruthy();
  });

  it('launches into Today', () => {
    const index = read(join(APP, 'index.tsx'));
    expect(index).toContain("'/today'");
    expect(index).not.toContain("'/command'");
  });

  it('keeps /command only as a compatibility redirect to /today', () => {
    const command = read(join(APP, '(tabs)', 'command', 'index.tsx'));
    expect(command).toContain('Redirect');
    expect(command).toContain("'/today'");
    expect(command).not.toContain('CommandScreen');
  });

  it('makes every football-operations workspace discoverable from Team without dumping eight controls into the roster', () => {
    const rosterHeader = read(join(MOBILE, 'src', 'team', 'RosterHeader.tsx'));
    expect(rosterHeader).toContain('FootballOperationsLauncher');

    const launcher = read(
      join(MOBILE, 'src', 'team', 'FootballOperationsLauncher.tsx'),
    );
    expect(launcher).toContain("'/(tabs)/front-office'");
    expect(launcher.match(/router\.push/g)).toHaveLength(1);

    const hub = read(join(APP, '(tabs)', 'front-office', 'index.tsx'));
    for (const route of [
      '/(tabs)/front-office/trade',
      '/(tabs)/front-office/contracts',
      '/(tabs)/front-office/free-agency',
      '/(tabs)/front-office/scouting',
      '/(tabs)/front-office/draft',
      '/(tabs)/front-office/staff',
      '/(tabs)/front-office/organization',
      '/(tabs)/front-office/roster-moves',
    ])
      expect(hub).toContain(route);

    const quickActions = read(
      join(MOBILE, 'src', 'screens', 'FrontOfficeQuickActions.tsx'),
    );
    expect(quickActions).toContain('/(tabs)/front-office/trade');
    expect(quickActions).toContain('/(tabs)/front-office/scouting');
  });

  it('keeps diagnostics out of the permanent tabs', () => {
    expect(layout).not.toMatch(/<Tabs\.Screen\s+name="diagnostics"/);
  });
});
