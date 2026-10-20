import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tokens } from '../src/design/tokens';
import {
  decisionSemanticLabel,
  medicalSemanticLabel,
  rosterSemanticLabel,
  warRoomProspectSemanticLabel,
} from '../src/accessibility/semanticLabels';

const MOBILE = join(process.cwd(), 'apps', 'mobile');

describe('Package F accessibility semantics', () => {
  it('keeps the primary touch-target baseline at least 44 points', () => {
    expect(tokens.touch.min).toBeGreaterThanOrEqual(44);
  });

  it('speaks Command Center decision state instead of relying on color', () => {
    expect(
      decisionSemanticLabel({
        title: 'Contract approval',
        detail: 'Owner approval required before the offer can be sent.',
        status: 'Needs approval',
        tone: 'warning',
      }),
    ).toBe(
      'Warning. Needs approval. Contract approval. Owner approval required before the offer can be sent.',
    );
  });

  it('speaks roster status and availability explicitly', () => {
    expect(
      rosterSemanticLabel({
        name: 'Marcus Hale',
        role: 'LT',
        rosterStatus: 'active',
        availability: 'limited',
      }),
    ).toContain('Active roster. Limited availability.');
  });

  it('keeps medical observation, recommendation, clearance and usage separate in speech', () => {
    const label = medicalSemanticLabel({
      name: 'Marcus Hale',
      role: 'LT',
      availability: 'limited',
      observation: 'ankle sprain',
      recommendation: 'limited',
      clearance: 'full',
      usage: '31 plays, 36 workload units',
    });
    expect(label).toContain('Medical observation: ankle sprain.');
    expect(label).toContain('Recommendation: limited.');
    expect(label).toContain('Clearance: full.');
    expect(label).toContain('Actual usage: 31 plays, 36 workload units.');
  });

  it('speaks War Room tier, role, need and staff-view count without a color-only grade', () => {
    expect(
      warRoomProspectSemanticLabel({
        name: 'Malik Boone',
        tier: 1,
        role: 'EDGE',
        need: 'high',
        staffViewCount: 2,
      }),
    ).toBe('Malik Boone. Tier 1. EDGE. High need. 2 staff views.');
  });

  it('keeps Dynamic Type, Reduce Motion and non-drag alternatives in the critical shell', () => {
    const txt = readFileSync(
      join(MOBILE, 'src', 'design', 'components', 'Txt.tsx'),
      'utf8',
    );
    const sting = readFileSync(
      join(MOBILE, 'src', 'onboarding', 'IslariaSting.tsx'),
      'utf8',
    );
    const cast = readFileSync(
      join(MOBILE, 'app', 'game', '[fixtureId]', 'cast.tsx'),
      'utf8',
    );
    const critical = [
      readFileSync(join(MOBILE, 'src', 'screens', 'TodayScreen.tsx'), 'utf8'),
      readFileSync(join(MOBILE, 'app', '(tabs)', 'team', 'index.tsx'), 'utf8'),
      readFileSync(
        join(MOBILE, 'app', '(tabs)', 'front-office', 'draft.tsx'),
        'utf8',
      ),
    ].join('\n');

    expect(txt).toContain('maxFontSizeMultiplier');
    expect(sting).toContain('plan.animated');
    expect(cast).toMatch(/reduceMotion|Reduce Motion/i);
    expect(critical).not.toMatch(/PanResponder|Draggable|GestureDetector/);
  });

  it('does not hard-truncate critical player identity text under Dynamic Type', () => {
    const rosterRow = readFileSync(
      join(MOBILE, 'src', 'team', 'RosterRow.tsx'),
      'utf8',
    );
    const identity = readFileSync(
      join(MOBILE, 'src', 'team', 'PlayerIdentityPanel.tsx'),
      'utf8',
    );
    const leagueTabs = readFileSync(
      join(MOBILE, 'src', 'league', 'LeagueAreaNav.tsx'),
      'utf8',
    );

    expect(rosterRow).not.toMatch(
      /<Txt variant="bodyStrong" numberOfLines=\{1\}>\s*\{shown\.name\}/,
    );
    expect(identity).not.toMatch(
      /<Txt variant="headline" numberOfLines=\{1\}>/,
    );
    expect(leagueTabs).not.toContain('numberOfLines={1}');
  });
});
