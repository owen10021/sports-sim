import { describe, expect, it } from 'vitest';
import {
  PRODUCTION_CLUB_IDENTITIES,
  productionClubIdentityHash,
} from '../src/index';

const OFFICIAL_NFL_NICKNAMES = [
  '49ers',
  'bears',
  'bengals',
  'bills',
  'broncos',
  'browns',
  'buccaneers',
  'cardinals',
  'chargers',
  'chiefs',
  'colts',
  'commanders',
  'cowboys',
  'dolphins',
  'eagles',
  'falcons',
  'giants',
  'jaguars',
  'jets',
  'lions',
  'packers',
  'panthers',
  'patriots',
  'raiders',
  'rams',
  'ravens',
  'saints',
  'seahawks',
  'steelers',
  'texans',
  'titans',
  'vikings',
];

describe('32-club production identity schema', () => {
  it('contains exactly 32 complete, uniquely identifiable fictional clubs', () => {
    expect(PRODUCTION_CLUB_IDENTITIES).toHaveLength(32);
    expect(new Set(PRODUCTION_CLUB_IDENTITIES.map((c) => c.clubId)).size).toBe(
      32,
    );
    expect(
      new Set(
        PRODUCTION_CLUB_IDENTITIES.map((c) => c.displayName.toLowerCase()),
      ).size,
    ).toBe(32);
    expect(
      new Set(PRODUCTION_CLUB_IDENTITIES.map((c) => c.abbreviation)).size,
    ).toBe(32);
    for (const club of PRODUCTION_CLUB_IDENTITIES) {
      expect(club.primaryMark).not.toBe(club.compactMark);
      expect(club.wordmark).toContain(club.nickname.toUpperCase());
      expect(club.palette.primary).toMatch(/^#[0-9A-F]{6}$/);
      expect(club.palette.secondary).toMatch(/^#[0-9A-F]{6}$/);
      expect(club.palette.neutral).toMatch(/^#[0-9A-F]{6}$/);
      expect(club.accessibility.lightMark).toBeTruthy();
      expect(club.accessibility.darkMark).toBeTruthy();
      expect(club.uniformConcept).toBeTruthy();
      expect(club.pattern).toBeTruthy();
      expect(club.stadiumArtHook).toBeTruthy();
      expect(club.regionArtHook).toBeTruthy();
    }
  });

  it('does not ship an official NFL nickname and is visually differentiated beyond recoloring', () => {
    for (const club of PRODUCTION_CLUB_IDENTITIES)
      expect(OFFICIAL_NFL_NICKNAMES).not.toContain(club.nickname.toLowerCase());
    expect(
      new Set(PRODUCTION_CLUB_IDENTITIES.map((c) => c.primaryMark)).size,
    ).toBe(32);
    expect(
      new Set(PRODUCTION_CLUB_IDENTITIES.map((c) => c.pattern)).size,
    ).toBeGreaterThanOrEqual(8);
    expect(
      new Set(PRODUCTION_CLUB_IDENTITIES.map((c) => c.uniformConcept)).size,
    ).toBeGreaterThanOrEqual(8);
  });

  it('has a deterministic authored-content hash', () => {
    expect(productionClubIdentityHash()).toMatch(/^[0-9a-f]{64}$/);
    expect(productionClubIdentityHash()).toBe(productionClubIdentityHash());
  });
});
