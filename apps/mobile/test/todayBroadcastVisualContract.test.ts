import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('Today broadcast front-office visual contract', () => {
  it('uses a flat broadcast masthead instead of a boxed club card with a fake badge', () => {
    const hero = read('src/design/components/FranchiseHero.tsx');
    expect(hero).not.toContain('backgroundColor: tokens.color.raised');
    expect(hero).not.toContain('const badge');
    expect(hero).not.toContain('width: badge');
    expect(hero).not.toContain('height: badge');
    expect(hero).not.toContain('{abbreviation}');
    expect(hero).toContain('clubName.toUpperCase()');
    expect(hero).toContain('detail.toUpperCase()');
  });

  it('renders franchise facts as one broadcast line rather than three boxed stat cells', () => {
    const hero = read('src/design/components/FranchiseHero.tsx');
    expect(hero).toContain("separator = ' | '");
    expect(hero).toContain('fact.value');
    expect(hero).toContain('fact.label.toUpperCase()');
    expect(hero).not.toContain('borderRightWidth');
  });

  it('puts a dedicated TODAY cue directly above the lead situation', () => {
    const today = read('src/screens/TodayScreen.tsx');
    expect(today).toContain('TODAY');
    expect(today).not.toContain('<ModuleTitle>Your desk</ModuleTitle>');
    expect(today.indexOf('TODAY')).toBeLessThan(
      today.indexOf('<SituationCard'),
    );
  });

  it('keeps the quiet desk state flat instead of turning no-news into a green dashboard banner', () => {
    const situation = read('src/screens/SituationCard.tsx');
    expect(situation).toContain('compact ? (');
    expect(situation).not.toContain('backgroundColor: tokens.color.raised');
    expect(situation).toContain('row.title');
    expect(situation).toContain('row.detail');
  });

  it('does not need a presentation-only abbreviation badge in Today anymore', () => {
    const today = read('src/screens/TodayScreen.tsx');
    expect(today).not.toContain('PACKAGE_F_PLAYABLE_FRANCHISES');
    expect(today).not.toContain('abbreviation={abbreviation}');
  });
});
