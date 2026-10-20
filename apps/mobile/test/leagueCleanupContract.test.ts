import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

const SECONDARY = [
  'app/(tabs)/league/people.tsx',
  'app/(tabs)/league/transactions.tsx',
  'app/(tabs)/league/records.tsx',
  'app/(tabs)/league/history.tsx',
] as const;

describe('League cleanup contract', () => {
  it.each(SECONDARY)('%s stays inside the persistent League shell', (path) => {
    const source = read(path);
    expect(source).toContain('LeagueShellHeader');
    expect(source).not.toContain('WorkspaceHeader');
    expect(source).not.toContain('WorkspacePanel');
  });

  it('strips synthetic labels from staff-facing League UI', () => {
    const people = read('app/(tabs)/league/people.tsx');
    const person = read('app/(tabs)/league/person/[personId].tsx');
    expect(people).toContain('footballDisplayName(person.name)');
    expect(person).toContain('footballDisplayName(person.name)');
    expect(person).toContain('footballDisplayName(role.organizationName)');
  });

  it('summarizes and groups authority instead of dumping raw rights strings', () => {
    const source = read('app/(tabs)/league/person/[personId].tsx');
    expect(source).toContain('groupAuthorityAreas');
    expect(source).not.toContain(
      "item.rights.map(humanizeTeamValue).join(' · ')",
    );
    expect(source).not.toContain('<EvidenceRow');
  });

  it('uses human-readable dates on person and transaction screens', () => {
    const person = read('app/(tabs)/league/person/[personId].tsx');
    const transactions = read('app/(tabs)/league/transactions.tsx');
    expect(person).toContain('formatSimDate');
    expect(transactions).toContain('formatSimDate');
  });

  it('turns the transaction wire into identifiable football activity', () => {
    const source = read('app/(tabs)/league/transactions.tsx');
    expect(source).toContain('transactionActivityLabel');
    expect(source).toContain('product.playerProfile');
    expect(source).not.toContain(
      '<Txt variant="bodyStrong">{transactionLabel(transaction)}</Txt>',
    );
  });

  it('does not show unset record rows before any games exist', () => {
    const source = read('app/(tabs)/league/records.tsx');
    expect(source).toContain('Records will appear after games are played.');
    expect(source).not.toContain("'Not set'");
  });
});
