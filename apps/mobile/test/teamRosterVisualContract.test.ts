import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('Team roster and player profile visual contract', () => {
  it('compresses roster controls into at most two rails instead of three labeled filter blocks', () => {
    const header = read('src/team/RosterHeader.tsx');
    expect(header).toContain('Search players');
    expect((header.match(/<ChipRail/g) ?? []).length).toBeLessThanOrEqual(2);
    expect(header).not.toContain('function RailLabel');
    expect(header).not.toContain('<RailLabel>POSITION</RailLabel>');
    expect(header).not.toContain('<RailLabel>STATUS</RailLabel>');
    expect(header).not.toContain('<RailLabel>SORT</RailLabel>');
  });

  it('makes player comparison an explicit roster mode instead of a permanent plus button', () => {
    const route = read('app/(tabs)/team/index.tsx');
    const header = read('src/team/RosterHeader.tsx');
    const row = read('src/team/RosterRow.tsx');
    expect(route).toContain('comparisonMode');
    expect(route).toContain('comparisonMode={comparisonMode}');
    expect(header).toContain('Compare players');
    expect(row).toContain('comparisonMode');
    expect(row).toMatch(/comparisonMode\s*&&/);
    expect(row).not.toContain("{comparing ? '✓' : '+'}");
  });

  it('uses a flat personnel-board row instead of a pill-heavy mini card', () => {
    const row = read('src/team/RosterRow.tsx');
    expect(row).not.toContain('borderRadius: 6');
    expect(row).not.toContain('shown.overall');
    expect(row).toContain('shown.availability.label');
    expect(row).toContain('shown.contract');
    expect(row).toContain('{shown.age}');
  });

  it('uses an honest player identity header instead of a fake initials portrait card', () => {
    const identity = read('src/team/PlayerIdentityPanel.tsx');
    expect(identity).not.toContain('const initials');
    expect(identity).not.toContain('borderRadius: 14');
    expect(identity).toContain('borderLeftWidth: 4');
    expect(identity).not.toContain('OVR');
    expect(identity).toContain('{role}');
  });

  it('uses flat underline tabs on player profiles', () => {
    const tabs = read('src/team/PlayerProfileTabs.tsx');
    expect(tabs).not.toContain('borderRadius: 10');
    expect(tabs).toContain('borderBottomWidth: selected ? 3');
    expect(tabs).not.toContain('backgroundColor: selected');
  });

  it('replaces rounded player-profile cards with flat football sections', () => {
    const route = read('app/(tabs)/team/player/[playerId].tsx');
    const section = read('src/team/PlayerProfileSection.tsx');
    expect(route).toContain('PlayerProfileSection');
    expect(route).not.toContain('function Panel(');
    expect(route).not.toContain('borderRadius: 12');
    expect(section).toContain('borderTopWidth: tokens.hairlineWidth');
    expect(section).toContain('borderLeftWidth: 3');
    expect(section).not.toContain('borderRadius');
    expect(section).not.toContain('toUpperCase()');
  });
});
