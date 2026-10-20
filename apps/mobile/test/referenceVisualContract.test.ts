import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('reference-led R1 visual grammar', () => {
  it('builds Today from franchise identity, operations, schedule and league modules', () => {
    const source = read('src/screens/TodayScreen.tsx');
    expect(source).toContain('FranchiseHero');
    expect(source).toContain('buildTodayFranchiseFacts');
    expect(source).toContain("label: 'Record'");
    expect(source).toContain("label: 'Cap space'");
    expect(source).toContain("label: 'Picks'");
    expect(source).toContain('FrontOfficeQuickActions');
    expect(source).toContain('ScheduleStrip');
    expect(source).toContain('LeagueWire');
    expect(source).not.toContain('<ClubMasthead');
    expect(source).not.toContain('<FootballSection');
    expect(source).not.toContain('title="Today"');
  });

  it('keeps Today dense and football-native instead of a rounded-card dashboard', () => {
    const hero = read('src/design/components/FranchiseHero.tsx');
    const situation = read('src/screens/SituationCard.tsx');
    const operations = read('src/screens/FrontOfficeQuickActions.tsx');
    const schedule = read('src/screens/ScheduleStrip.tsx');
    const wire = read('src/screens/LeagueWire.tsx');
    expect(hero).not.toContain('borderRadius: 14');
    expect(situation).not.toContain('borderRadius: 12');
    expect(operations).not.toContain('borderRadius: 12');
    expect(schedule).not.toContain('borderRadius: 12');
    expect(wire).not.toContain('borderRadius: 12');
    expect(operations).toContain('/(tabs)/front-office/free-agency');
    expect(operations).toContain('/(tabs)/front-office/draft');
    expect(operations).toContain('/(tabs)/front-office/staff');
  });

  it('puts live football context above the operations menu on Today', () => {
    const source = read('src/screens/TodayScreen.tsx');
    expect(source.indexOf('<ScheduleStrip')).toBeLessThan(
      source.indexOf('<FrontOfficeQuickActions'),
    );
    expect(source).toContain(
      '<ModuleTitle>{model.scheduleHeading}</ModuleTitle>',
    );
    expect(source).not.toContain('<ModuleTitle>Game week</ModuleTitle>');
    expect(source).toContain('compact={model.quietState}');
    expect(source).toContain('<FranchiseHero');
    expect(source).toContain('compact');
  });

  it('gives football operations hierarchy instead of eight equal settings rows', () => {
    const source = read('src/screens/FrontOfficeQuickActions.tsx');
    expect(source).toContain('PRIMARY_ACTIONS');
    expect(source).toContain('SECONDARY_ACTIONS');
    expect(source).not.toContain('GM WORK');
    expect(source).toContain("label: 'Roster'");
    expect(source).toContain("label: 'Scouting'");
    expect(source).toContain('PrimaryAction');
    expect(source).toContain('SecondaryAction');
    expect(source).not.toContain('const rows = [');
  });

  it('keeps the quiet desk state and Continue control visually compact', () => {
    const situation = read('src/screens/SituationCard.tsx');
    const continueBar = read('src/design/components/StickyActionBar.tsx');
    expect(situation).toContain('compact = false');
    expect(situation).toContain("flexDirection: 'row'");
    expect(continueBar).toContain('paddingVertical: tokens.space.xxs');
  });

  it('uses the same franchise identity system on the roster instead of a text masthead', () => {
    const source = read('src/team/RosterHeader.tsx');
    expect(source).toContain('TeamShellHeader');
    expect(source).not.toContain('<ClubMasthead');
  });

  it('renders roster players as compact personnel rows without leaking hidden ratings', () => {
    const row = read('src/team/RosterRow.tsx');
    const header = read('src/team/RosterHeader.tsx');
    expect(row).toContain('width: 42');
    expect(row).not.toContain('shown.overall');
    expect(header).toContain('AGE');
    expect(header).not.toContain('OVR');
    expect(row).not.toContain('{shown.role} · {shown.age} · {shown.status}');
  });

  it('uses a game-like player identity panel with club-visible facts and no Potential field', () => {
    const source = read('app/(tabs)/team/player/[playerId].tsx');
    const identity = read('src/team/PlayerIdentityPanel.tsx');
    expect(source).toContain('PlayerIdentityPanel');
    expect(source).toContain('PlayerProfileTabs');
    expect(source).not.toContain('profile.rating');
    expect(identity).not.toContain('OVR');
    expect(source).not.toMatch(/potential/i);
    expect(identity).not.toMatch(/potential/i);
    expect(source).not.toContain('<ClubMasthead');
    expect(source).not.toContain('<FootballSection');
  });

  it('builds League as a persistent season shell instead of a prose destination list', () => {
    const source = read('app/(tabs)/league/index.tsx');
    const nav = read('src/league/LeagueAreaNav.tsx');
    expect(source).toContain('LeagueShellHeader');
    expect(source).toContain('LeagueStandingsPanel');
    expect(source).toContain('LeagueWeekPanel');
    expect(nav).toContain('PRIMARY_AREAS');
    expect(nav).toContain('SECONDARY_AREAS');
    expect(source).not.toContain('<SectionHeader');
    expect(source).not.toContain('recorded facts, not generated story sludge');
  });

  it('derives standings from full season history instead of the 20-game league wire window', () => {
    const source = read('app/(tabs)/league/index.tsx');
    expect(source).toContain('product.seasonHistory(season)');
    expect(source).toContain('seasonHistory.games');
    expect(source).not.toContain(
      'deriveLeagueStandings(directory.organizations, week.results)',
    );
  });

  it('builds Career around GM identity, authority tiles and history rather than stacked document rows', () => {
    const source = read('src/career/CareerScreen.tsx');
    const dashboard = read('src/career/CareerDashboard.tsx');
    expect(source).toContain('CareerIdentityCard');
    expect(source).toContain('gmName={model.gmName}');
    expect(dashboard).toContain('gmName');
    expect(source).toContain('CareerAuthorityGrid');
    expect(source).toContain('CareerHistoryPanel');
    expect(source).not.toContain('<ClubMasthead');
    expect(source).not.toContain('<FootballSection');
  });

  it('makes new-career setup club-first and game-like instead of generic form rows', () => {
    const source = read('src/onboarding/WelcomeFlow.tsx');
    expect(source).toContain('FranchiseChoiceCard');
    expect(source).toContain('GuidanceSegment');
    expect(source).not.toContain('<ClubMasthead');
    expect(source).not.toContain('<ChoiceRow');
  });

  it('uses broadcast-style front-office workspace chrome instead of stacked admin cards', () => {
    const header = read('src/design/components/WorkspaceHeader.tsx');
    const panel = read('src/design/components/WorkspacePanel.tsx');
    expect(header).toContain('borderLeftWidth: 4');
    expect(header).toContain('WORKSPACE');
    expect(header).not.toContain('borderRadius: 12');
    expect(panel).toContain('borderTopWidth: tokens.hairlineWidth');
    expect(panel).toContain('borderLeftWidth: 3');
    expect(panel).not.toContain('borderRadius: tokens.radius.md');
  });

  it('treats Continue as a compact game control rather than a full-width form submit', () => {
    const source = read('src/design/components/StickyActionBar.tsx');
    expect(source).toContain("flexDirection: 'row'");
    expect(source).toContain('minWidth: 116');
    expect(source).not.toContain('minHeight: 52');
  });
});
