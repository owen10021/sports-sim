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
      expect(source).not.toMatch(/Ã‚|Ãƒ|Ã¢â‚¬â„¢|Ã¢â‚¬â€œ|Ã¯Â¿Â½/);
    }
  });
  it('carries the selected club identity into the Today masthead', () => {
    const today = read('src/screens/TodayScreen.tsx');
    const hero = read('src/design/components/FranchiseHero.tsx');
    expect(today).toContain('clubIdentityForOrganization');
    expect(today).toContain('identity={clubIdentity ?? undefined}');
    expect(hero).toContain('ProductionClubMark');
    expect(hero).toContain('identity?: ProductionClubIdentityV1');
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
    expect(transactions).toContain('ProductionClubMark');
    expect(transactions).toContain('clubIdentityForOrganization');
    expect(transactions).toContain('personId={transaction.playerIds[0]}');
    expect(transactions).toContain(
      'seedVersion={R2A_VISUAL_IDENTITY_SEED_VERSION}',
    );
    expect(transactions).not.toMatch(
      /referencePlayerId|referenceDisplayName|capabilit|overall|potential/i,
    );
  });
  it('carries both clubs through the Today league pulse into shared production marks', () => {
    const today = read('src/screens/TodayScreen.tsx');
    const wire = read('src/screens/LeagueWire.tsx');
    expect(today).toContain('commandCenter!.aroundLeague');
    expect(today).toContain('homeOrganizationId');
    expect(today).toContain('awayOrganizationId');
    expect(wire).toContain('clubIdentityForOrganization');
    expect(wire).toContain('ProductionClubMark');
    expect(wire).toContain('identityRow.homeOrganizationId');
    expect(wire).toContain('identityRow.awayOrganizationId');
    expect(wire).not.toMatch(
      /referencePlayerId|referenceDisplayName|capabilit|overall|potential/i,
    );
  });
  it('gives the real League teams surface club identity beyond recoloring', () => {
    const teams = read('app/(tabs)/league/teams.tsx');
    const detail = read('app/(tabs)/league/team/[organizationId].tsx');
    expect(teams).toContain('ProductionClubMark');
    expect(detail).toContain('ProductionClubMark');
    expect(teams).toContain('clubIdentityForOrganization');
    expect(detail).toContain('clubIdentityForOrganization');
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
