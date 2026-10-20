import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('Career GM dossier visual contract', () => {
  it('renders Career on the personnel surface rather than another dark dashboard', () => {
    const source = read('src/career/CareerScreen.tsx');
    expect(source).toContain('surface="personnel"');
  });

  it('uses a flat identity dossier with no fake initials portrait or rounded hero card', () => {
    const source = read('src/career/CareerDashboard.tsx');
    expect(source).toContain('useProductSurface');
    expect(source).toContain('borderLeftWidth: 4');
    expect(source).not.toContain('const initials');
    expect(source).not.toContain('borderRadius: 14');
    expect(source).not.toContain('width: 66');
  });

  it('presents authority as a compact list rather than equal dashboard tiles', () => {
    const source = read('src/career/CareerDashboard.tsx');
    expect(source).not.toContain("flexWrap: 'wrap'");
    expect(source).not.toContain('flexBasis: 150');
    expect(source).not.toContain('borderRadius: 12');
    expect(source).toContain('borderBottomWidth: tokens.hairlineWidth');
  });

  it('keeps the career log flat and separated by dossier rules', () => {
    const source = read('src/career/CareerDashboard.tsx');
    expect(source).toContain('surface.hairline');
    expect(source).not.toContain('backgroundColor: tokens.color.raised');
  });
});
