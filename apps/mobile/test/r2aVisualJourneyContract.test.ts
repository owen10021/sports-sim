import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..');
const visualJourney = () =>
  readFileSync(join(ROOT, 'qa', 'visual', 'first-hour.spec.ts'), 'utf8');

describe('R2A visual journey contract', () => {
  it('captures the real league identity surfaces needed for human R2A review', () => {
    const source = visualJourney();
    expect(source).toContain("'04b-today-club-identity.png'");
    expect(source).toContain("'06b-league-teams.png'");
    expect(source).toContain("'06c-league-people.png'");
    expect(source).toContain("'06d-league-transactions.png'");
    expect(source).toContain("'06e-league-team-detail.png'");
    expect(source).toContain("getByRole('tab', { name: 'Teams' })");
    expect(source).toContain("getByRole('tab', { name: 'People' })");
    expect(source).toContain("getByRole('tab', { name: 'Transactions' })");
  });
});
