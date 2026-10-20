import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('Personnel Binder visual contract', () => {
  it('defines a dedicated light personnel palette from the approved Figma direction', () => {
    const tokens = read('src/design/tokens.ts');
    expect(tokens).toContain("personnelBase: '#F0EDE0'");
    expect(tokens).toContain("personnelRaised: '#E7E2D2'");
    expect(tokens).toContain("personnelText: '#0F1212'");
    expect(tokens).toContain("personnelTextDim: '#575952'");
    expect(tokens).toContain("personnelHairline: '#B8B2A3'");
    expect(tokens).toContain("personnelSection: '#593314'");
    expect(tokens).toContain("personnelChip: '#1A1F24'");
  });

  it('lets the shared text primitive inherit broadcast versus personnel surface colors', () => {
    const surface = read('src/design/ProductSurfaceProvider.tsx');
    const txt = read('src/design/components/Txt.tsx');
    expect(surface).toContain("'broadcast' | 'personnel'");
    expect(surface).toContain('useProductSurface');
    expect(txt).toContain('useProductSurface');
    expect(txt).toContain('surface.text');
    expect(txt).toContain('surface.textDim');
  });

  it('switches iOS status-bar contrast with the active product surface', () => {
    const surface = read('src/design/ProductSurfaceProvider.tsx');
    expect(surface).toContain("from 'expo-status-bar'");
    expect(surface).toContain("mode === 'personnel' ? 'dark' : 'light'");
    expect(surface).toContain('<StatusBar');
  });

  it('renders the roster as a Personnel Binder surface, not the dark broadcast shell', () => {
    const route = read('app/(tabs)/team/index.tsx');
    const header = read('src/team/TeamShellHeader.tsx');
    expect(route).toContain('ProductSurfaceProvider');
    expect(route).toContain('mode="personnel"');
    expect(route).toContain('tokens.color.personnelBase');
    expect(header).not.toContain('FranchiseHero');
    expect(header).toContain('FOOTBALL OPERATIONS');
    expect(header).toContain('{active.toUpperCase()}');
  });

  it('uses filled personnel filter chips matching the binder reference', () => {
    const chip = read('src/design/components/FilterChip.tsx');
    expect(chip).toContain('tokens.radius.pill');
    expect(chip).toContain('surface.chip');
    expect(chip).toContain('theme.accent');
    expect(chip).toContain('surface.onChip');
  });

  it('renders player dossiers on the personnel surface while Today stays broadcast', () => {
    const profile = read('app/(tabs)/team/player/[playerId].tsx');
    const today = read('src/screens/TodayScreen.tsx');
    expect(profile).toContain('surface="personnel"');
    expect(today).not.toContain('surface="personnel"');
  });

  it('uses personnel dividers and ink on roster/profile components instead of dark global colors', () => {
    for (const path of [
      'src/team/RosterHeader.tsx',
      'src/team/RosterRow.tsx',
      'src/team/PlayerIdentityPanel.tsx',
      'src/team/PlayerProfileSection.tsx',
      'src/team/PlayerProfileTabs.tsx',
    ]) {
      const source = read(path);
      expect(source, path).toContain('useProductSurface');
      expect(source, path).not.toContain('tokens.color.hairline');
    }
  });
});
