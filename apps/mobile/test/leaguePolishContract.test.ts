import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('League polish contract', () => {
  it.each([
    'app/(tabs)/league/team/[organizationId].tsx',
    'app/(tabs)/league/person/[personId].tsx',
    'app/(tabs)/league/season/[season].tsx',
  ])(
    '%s uses League detail grammar instead of generic workspace chrome',
    (path) => {
      const source = read(path);
      expect(source).toContain('LeagueDetailHeader');
      expect(source).not.toContain('WorkspaceHeader');
      expect(source).not.toContain('WorkspacePanel');
    },
  );

  it('keeps League overview panels flat rather than rounded dashboard cards', () => {
    const source = read('src/league/LeagueDashboard.tsx');
    expect(source).not.toContain('borderRadius: 12');
    expect(source).not.toContain('backgroundColor: tokens.color.raised');
  });

  it('keeps More navigation compact', () => {
    const source = read('src/league/LeagueAreaNav.tsx');
    expect(source).toContain('minHeight: 26');
    expect(source).not.toContain('minHeight: 34');
  });

  it('uses natural schedule summary copy', () => {
    const source = read('app/(tabs)/league/schedule.tsx');
    expect(source).not.toContain('your games');
    expect(source).toContain('upcoming game');
  });

  it('presents the league wire as human activity copy', () => {
    const source = read('src/league/LeagueDashboard.tsx');
    expect(source).toContain('Latest move');
    expect(source).toContain('sentenceCaseTransaction');
    expect(source).not.toContain('TRANSACTIONS');
  });
});
