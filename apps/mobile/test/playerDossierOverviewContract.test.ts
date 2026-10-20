import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const source = readFileSync(
  join(MOBILE, 'app', '(tabs)', 'team', 'player', '[playerId].tsx'),
  'utf8',
);

describe('Personnel Binder player dossier overview', () => {
  it('summarizes the current club file instead of leaving preseason Overview blank', () => {
    expect(source).toContain('title="Personnel file"');
    expect(source).toContain('label="Staff reports"');
    expect(source).toContain('label="Medical"');
    expect(source).toContain('label="Development"');
    expect(source).toContain('No staff report on file');
    expect(source).toContain('No current designation');
    expect(source).toContain('No development note on file');
  });

  it('preserves unknown-versus-absent medical information', () => {
    expect(source).toContain('profile.health === null');
    expect(source).toContain('No medical file visible to club');
  });

  it('keeps the summary knowledge-safe', () => {
    expect(source).not.toContain('profile.rating');
    expect(source).not.toContain('OVR');
    expect(source).not.toMatch(/potential/i);
  });
});
