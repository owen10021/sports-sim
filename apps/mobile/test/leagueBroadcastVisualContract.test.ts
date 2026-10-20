import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('League broadcast visual contract', () => {
  it('keeps standings as a flat table instead of an outlined dashboard box', () => {
    const source = read('src/league/LeagueDashboard.tsx');
    expect(source).toContain('LeagueStandingsPanel');
    expect(source).toContain('borderBottomWidth: tokens.hairlineWidth');
    expect(source).not.toContain(
      "overflow: 'hidden',\n          borderWidth: tokens.hairlineWidth,\n          borderColor: tokens.color.hairline,",
    );
  });

  it('keeps league activity in flat broadcast rows', () => {
    const source = read('src/league/LeagueDashboard.tsx');
    expect(source).toContain('LEAGUE WIRE');
    expect(source).toContain('Latest move');
    expect(source).toContain('borderTopWidth: tokens.hairlineWidth');
    expect(source).not.toContain('backgroundColor: tokens.color.raised');
  });

  it('keeps the season shell compact rather than adding another hero card', () => {
    const source = read('src/league/LeagueShellHeader.tsx');
    expect(source).toContain('LEAGUE');
    expect(source).toContain('LeagueAreaNav');
    expect(source).not.toContain('FranchiseHero');
    expect(source).not.toContain('borderRadius: 12');
  });
});
