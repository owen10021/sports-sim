import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const MOBILE = join(__dirname, '..');
const read = (path: string) => readFileSync(join(MOBILE, path), 'utf8');

describe('R2A identity surfaces', () => {
  it('keeps R2A-owned identity surfaces free of encoding mojibake', () => {
    for (const source of [
      read('app/(tabs)/league/transactions.tsx'),
      read('app/(tabs)/league/people.tsx'),
      read('src/team/RosterRow.tsx'),
      read('src/team/PlayerIdentityPanel.tsx'),
    ]) {
      expect(source).not.toMatch(/Â|Ã|â€™|â€“|ï¿½/);
    }
  });
  it('uses the shared portrait on roster rows and player profiles', () => {
    const roster = read('src/team/RosterRow.tsx');
    const profile = read('src/team/PlayerIdentityPanel.tsx');
    expect(roster).toContain('PersonPortrait');
    expect(roster).toContain('personId={row.playerId}');
    expect(profile).toContain('PersonPortrait');
    expect(profile).toContain('personId={personId}');
  });

  it('uses the same persistent portrait system on the real League people surface', () => {
    const people = read('app/(tabs)/league/people.tsx');
    expect(people).toContain('PersonPortrait');
    expect(people).toContain('personId={person.personId}');
    expect(people).toContain('seedVersion={R2A_VISUAL_IDENTITY_SEED_VERSION}');
    expect(people).not.toMatch(
      /referencePlayerId|referenceDisplayName|capabilit|overall|potential/i,
    );
  });
  it('uses the same persistent portrait system on league transaction activity without reference identity', () => {
    const transactions = read('app/(tabs)/league/transactions.tsx');
    expect(transactions).toContain('PersonPortrait');
    expect(transactions).toContain('personId={transaction.playerIds[0]}');
    expect(transactions).toContain(
      'seedVersion={R2A_VISUAL_IDENTITY_SEED_VERSION}',
    );
    expect(transactions).not.toMatch(
      /referencePlayerId|referenceDisplayName|capabilit|overall|potential/i,
    );
  });
  it('derives identity only from stable football person id plus the frozen visual seed', () => {
    for (const source of [
      read('src/team/RosterRow.tsx'),
      read('src/team/PlayerIdentityPanel.tsx'),
    ]) {
      expect(source).toContain(
        'seedVersion={R2A_VISUAL_IDENTITY_SEED_VERSION}',
      );
      expect(source).not.toMatch(
        /referencePlayerId|referenceDisplayName|capabilit|overall|potential/i,
      );
    }
  });
});
