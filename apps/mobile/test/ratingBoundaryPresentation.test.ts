import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('Recovery R1 rating boundary', () => {
  it('does not expose capability-derived OVR on the roster board', () => {
    const route = read('app/(tabs)/team/index.tsx');
    const row = read('src/team/RosterRow.tsx');
    const header = read('src/team/RosterHeader.tsx');
    const controller = read('src/team/rosterController.ts');
    const presenter = read('src/team/playerPresenter.ts');

    expect(route).not.toContain('.rating');
    expect(route).not.toContain('OVR');
    expect(row).not.toContain('shown.overall');
    expect(header).not.toContain('OVR');
    expect(controller).not.toContain("'overall'");
    expect(controller).not.toContain('.rating');
    expect(presenter).not.toContain('row.rating');
  });

  it('does not expose capability-derived rating or attributes on player profiles', () => {
    const route = read('app/(tabs)/team/player/[playerId].tsx');
    const identity = read('src/team/PlayerIdentityPanel.tsx');

    expect(route).not.toContain('profile.rating');
    expect(route).not.toContain('PlayerAttributeGrid');
    expect(identity).not.toContain('OVR');
    expect(identity).not.toContain('overall');
  });

  it('does not speak a hidden-truth overall through accessibility labels', () => {
    const semantics = read('src/accessibility/semanticLabels.ts');
    expect(semantics).not.toContain('readonly overall: number');
    expect(semantics).not.toContain('input.overall');
  });
});
