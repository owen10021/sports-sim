import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const source = readFileSync(
  join(MOBILE, 'src', 'team', 'RosterHeader.tsx'),
  'utf8',
);

describe('roster sort rail phone contract', () => {
  it('keeps expanded sort options on one horizontal rail without wrapping', () => {
    expect(source).toContain('horizontal');
    expect(source).toContain("['role', 'name', 'age', 'status', 'contract']");
    expect(source).not.toContain("flexWrap: 'wrap'");
  });
});
