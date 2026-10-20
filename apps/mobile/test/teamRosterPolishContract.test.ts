import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('Team roster and player profile phone-polish contract', () => {
  it('keeps the roster personnel-only with no front-office shortcuts', () => {
    const route = read('app/(tabs)/team/index.tsx');
    expect(route).not.toContain('FootballOperationsLauncher');
    expect(route).not.toMatch(
      /Free Agency|Trade center|Scouting|Contracts|Draft/,
    );
  });

  it('keeps the roster header compact with one filter rail and a collapsed sort control', () => {
    const header = read('src/team/RosterHeader.tsx');
    expect((header.match(/<ChipRail/g) ?? []).length).toBe(1);
    expect(header).toContain('Sort:');
    expect(header).toContain('sortExpanded');
    expect(header).not.toContain("label: 'Players'");
    expect(header).not.toContain("label: 'Showing'");
  });

  it('does not waste roster width on neutral availability copy', () => {
    const row = read('src/team/RosterRow.tsx');
    expect(row).toContain("shown.availability.tone !== 'neutral'");
    expect(row).not.toContain('width: 82');
    expect(row).not.toContain('width: 64');
  });

  it('uses a compact broadcast-style player header with no POSITION label', () => {
    const identity = read('src/team/PlayerIdentityPanel.tsx');
    expect(identity).not.toContain('POSITION');
    expect(identity).toContain('{role} · {name}');
    expect(identity).toContain('Age {age} · {rosterStatus}');
    expect(identity).toContain('{availability}');
    expect(identity).toContain('{contract}');
    expect(identity).not.toContain('Games');
  });

  it('suppresses low-value empty overview sections when there is nothing to report', () => {
    const route = read('app/(tabs)/team/player/[playerId].tsx');
    expect(route).toContain("availability.label !== 'No designation'");
    expect(route).toContain('latestObservation !== null');
    expect(route).not.toContain('No development report on file.');
  });

  it('keeps routine roster rows quiet and reserves secondary text for real signals', () => {
    const presenter = read('src/team/playerPresenter.ts');
    const row = read('src/team/RosterRow.tsx');
    expect(presenter).toContain('years === 1');
    expect(presenter).not.toContain('`${years} yrs · through');
    expect(row).toContain("shown.status !== 'Active'");
    expect(row).toContain("shown.availability.tone !== 'neutral'");
    expect(row).toContain('minHeight: 50');
  });

  it('keeps capability-derived numeric attributes out of the R1 player dossier', () => {
    const route = read('app/(tabs)/team/player/[playerId].tsx');
    expect(route).not.toContain('PlayerAttributeGrid');
    expect(route).not.toContain('profile.rating');
    expect(route).not.toContain('title="Attributes"');
  });

  it('does not expose generic roster-authority actions as player-specific moves', () => {
    const route = read('app/(tabs)/team/player/[playerId].tsx');
    expect(route).not.toContain('playerActionPresentation');
    expect(route).not.toContain('DecisionRow');
    expect(route).not.toContain('title="Your moves"');
    expect(route).not.toContain('profile.actions.map');
  });

  it('keeps preseason and neutral player states compact on Overview', () => {
    const route = read('app/(tabs)/team/player/[playerId].tsx');
    const identity = read('src/team/PlayerIdentityPanel.tsx');
    expect(route).toContain('profile.football.gamesPlayed > 0');
    expect(route).toContain('Season stats start with Week 1');
    expect(route).toContain("availability.tone !== 'neutral'");
    expect(identity).toContain("availabilityTone !== 'neutral'");
  });

  it('does not reserve a blank status column on the normal roster and labels compare selection clearly', () => {
    const header = read('src/team/RosterHeader.tsx');
    const row = read('src/team/RosterRow.tsx');
    expect(header).not.toContain('>\n          STATUS\n        </Txt>');
    expect(header).toContain("comparisonMode ? 'PICK' : ''");
    expect(row).toContain("shown.status !== 'Active'");
  });

  it('renders comparison as its own personnel board using only visible club facts', () => {
    const route = read('app/(tabs)/team/index.tsx');
    expect(route).toContain('comparisonFacts');
    expect(route).toContain("label: 'Contract'");
    expect(route).toContain("label: 'Cap hit'");
    expect(route).toContain("label: 'Availability'");
    expect(route).toContain("label: 'Staff reports'");
    expect(route).toContain("label: 'Games'");
    expect(route).toContain('VISIBLE CLUB FACTS');
    expect(route).toContain('Change players');
    expect(route).not.toContain('.rating');
    expect(route).not.toContain('OVR');
    expect(route).not.toContain('Attributes');
    expect(route).toContain('comparison === null ?');
  });

  it('uses football-language comparison values instead of internal jargon or dead rows', () => {
    const route = read('app/(tabs)/team/index.tsx');
    expect(route).toContain('Signed through');
    expect(route).toContain('formatMoney');
    expect(route).not.toContain('footballWords(row.key)');
    expect(route).not.toContain('humanizeTeamValue(row.left)');
  });

  it('uses natural profile language and compact empty reports/history states', () => {
    const route = read('app/(tabs)/team/player/[playerId].tsx');
    expect(route).toContain('Signed through ${contract.finalSeason}');
    expect(route).toContain('No medical or staff reports on file.');
    expect(route).toContain('Signed contract');
    expect(route).toContain('Joined roster');
    expect(route).toContain("toLocaleDateString('en-US'");
  });
});
