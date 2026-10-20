import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('source text encoding hygiene', () => {
  it('keeps user-facing football copy free of mojibake and placeholder separators', () => {
    const team = read('app/(tabs)/team/index.tsx');
    const league = read('src/league/LeagueDashboard.tsx');

    expect(team).not.toContain('â€”');
    expect(team).not.toContain('? Age');
    expect(league).not.toContain('Â·');
  });
});
