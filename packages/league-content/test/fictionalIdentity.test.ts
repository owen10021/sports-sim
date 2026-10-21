import { describe, expect, it } from 'vitest';
import {
  PRESEASON_REFERENCE_CUTOFF,
  PRESEASON_REFERENCE_TIME_ZONE,
  type ReferencePlayerV1,
  type ReferenceSnapshotV1,
} from '@sport-sim/reference-data';
import {
  compileFictionalIdentity,
  compileFictionalIdentityWithReview,
  normalizeDisplayName,
  type FictionalIdentityConfig,
} from '../src/index';

const fact = <T>(value: T) => ({
  value,
  effectiveAt: PRESEASON_REFERENCE_CUTOFF,
  sourceIds: ['source-1'],
});

const PLAYERS: readonly ReferencePlayerV1[] = [
  {
    referencePlayerId: 'ref-drake-maye',
    displayName: fact('Drake Maye'),
    position: fact('QB'),
    dateOfBirth: fact('2002-08-30'),
    experienceSeasons: fact(2),
    creditedSeasons: fact(2),
    accruedSeasons: fact(2),
    leagueEntry: fact({ kind: 'drafted', draftSeason: 2024, round: 1 }),
    heightInches: fact(76),
    weightPounds: fact(225),
  },
  {
    referencePlayerId: 'ref-rhamondre-stevenson',
    displayName: fact('Rhamondre Stevenson'),
    position: fact('RB'),
    dateOfBirth: fact('1998-02-23'),
    experienceSeasons: fact(5),
    creditedSeasons: fact(5),
    accruedSeasons: fact(5),
    leagueEntry: fact({ kind: 'drafted', draftSeason: 2021, round: 4 }),
    heightInches: fact(72),
    weightPounds: fact(227),
  },
  {
    referencePlayerId: 'ref-christian-gonzalez',
    displayName: fact('Christian Gonzalez'),
    position: fact('CB'),
    dateOfBirth: fact('2002-06-28'),
    experienceSeasons: fact(3),
    creditedSeasons: fact(3),
    accruedSeasons: fact(3),
    leagueEntry: fact({ kind: 'drafted', draftSeason: 2023, round: 1 }),
  },
  {
    referencePlayerId: 'ref-hunter-henry',
    displayName: fact('Hunter Henry'),
    position: fact('TE'),
    dateOfBirth: fact('1994-12-07'),
    experienceSeasons: fact(10),
    creditedSeasons: fact(10),
    accruedSeasons: fact(10),
    leagueEntry: fact({ kind: 'drafted', draftSeason: 2016, round: 2 }),
  },
  {
    referencePlayerId: 'ref-ben-brown',
    displayName: fact('Ben Brown'),
    position: fact('G'),
    dateOfBirth: fact('1998-05-19'),
    experienceSeasons: fact(4),
    creditedSeasons: fact(4),
    accruedSeasons: fact(4),
    leagueEntry: fact({ kind: 'undrafted', entrySeason: 2022 }),
  },
  {
    referencePlayerId: 'ref-joe-giles-harris',
    displayName: fact('Joe Giles-Harris'),
    position: fact('LB'),
    dateOfBirth: fact('1997-04-01'),
    experienceSeasons: fact(6),
    creditedSeasons: fact(6),
    accruedSeasons: fact(6),
    leagueEntry: fact({ kind: 'undrafted', entrySeason: 2019 }),
  },
];

const snapshot = (): ReferenceSnapshotV1 => ({
  schemaVersion: 1,
  snapshotId: 'identity-test-snapshot',
  effectiveAt: PRESEASON_REFERENCE_CUTOFF,
  timeZone: PRESEASON_REFERENCE_TIME_ZONE,
  normalizedDataSchemaVersion: 'reference-snapshot-v1',
  importerVersion: 'identity-test-importer-v1',
  sourceManifest: {
    version: 1,
    sources: [
      {
        sourceId: 'source-1',
        kind: 'official_league',
        locator: 'https://example.invalid/reference',
        retrievedAt: '2026-10-20T12:00:00Z',
        effectiveAt: PRESEASON_REFERENCE_CUTOFF,
      },
    ],
  },
  clubs: Array.from({ length: 32 }, (_, index) => ({
    referenceClubId: `ref-club-${String(index + 1).padStart(2, '0')}`,
    slot: index + 1,
    displayName: fact(`Reference Club ${index + 1}`),
  })),
  players: PLAYERS,
  memberships: PLAYERS.map((player, index) => ({
    playerId: player.referencePlayerId,
    clubId: `ref-club-${String((index % 2) + 1).padStart(2, '0')}`,
    status: fact('active' as const),
  })),
  contracts: [],
});

const CONFIG: FictionalIdentityConfig = {
  compilerVersion: 'fictional-identity-compiler-v1',
  identitySeedVersion: 'identity-seed-v1',
  namePolicyVersion: 'football-name-policy-v1',
  nameTierByReferencePlayerId: {
    'ref-drake-maye': 'cornerstone',
    'ref-rhamondre-stevenson': 'cornerstone',
    'ref-christian-gonzalez': 'starter',
    'ref-hunter-henry': 'starter',
    'ref-ben-brown': 'depth',
    'ref-joe-giles-harris': 'depth',
  },
};

const referenceNames = new Set(
  PLAYERS.map((player) => normalizeDisplayName(player.displayName.value)),
);

describe('deterministic fictional identity compiler', () => {
  it('compiles byte-identically on repeat and is invariant to reference array insertion order', () => {
    const first = compileFictionalIdentity(snapshot(), CONFIG);
    const second = compileFictionalIdentity(
      structuredClone(snapshot()),
      CONFIG,
    );
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(first.contentHash).toMatch(/^[0-9a-f]{64}$/);

    const original = structuredClone(snapshot());
    const reversed: ReferenceSnapshotV1 = {
      ...original,
      clubs: [...original.clubs].reverse(),
      players: [...original.players].reverse(),
      memberships: [...original.memberships].reverse(),
    };
    expect(compileFictionalIdentity(reversed, CONFIG)).toEqual(first);
  });

  it('creates stable unique opaque person and club ids without leaking reference ids', () => {
    const content = compileFictionalIdentity(snapshot(), CONFIG);
    expect(content.clubs).toHaveLength(32);
    expect(new Set(content.clubs.map((club) => club.clubId)).size).toBe(32);
    expect(new Set(content.people.map((person) => person.personId)).size).toBe(
      content.people.length,
    );
    expect(
      content.people.every((person) =>
        /^person-[0-9a-f]{12}$/.test(person.personId),
      ),
    ).toBe(true);
    expect(
      content.people.every(
        (person) =>
          person.clubId === null || /^club-[0-9]{2}$/.test(person.clubId),
      ),
    ).toBe(true);

    const serialized = JSON.stringify(content);
    for (const player of PLAYERS) {
      expect(serialized).not.toContain(player.referencePlayerId);
    }
    for (const club of snapshot().clubs) {
      expect(serialized).not.toContain(club.referenceClubId);
    }
    expect(serialized).not.toContain('referencePlayerId');
    expect(serialized).not.toContain('referenceDisplayName');
  });

  it('never ships an exact reference full name and keeps every fictional name unique and credible', () => {
    const content = compileFictionalIdentity(snapshot(), CONFIG);
    const names = content.people.map((person) => person.displayName);
    expect(new Set(names.map(normalizeDisplayName)).size).toBe(names.length);
    for (const name of names) {
      expect(referenceNames.has(normalizeDisplayName(name))).toBe(false);
      expect(name).toMatch(/^[A-Z][A-Za-z'’-]+(?: [A-Z][A-Za-z'’\-]+)+$/);
      expect(name).not.toMatch(/test|football|player|mcdude|fake|random/i);
    }
  });

  it('uses stronger restrained echoes for cornerstones than depth players and flags close echoes for review', () => {
    const { review } = compileFictionalIdentityWithReview(snapshot(), CONFIG);
    const cornerstone = review.entries.filter(
      (entry) => entry.tier === 'cornerstone',
    );
    const starters = review.entries.filter((entry) => entry.tier === 'starter');
    const depth = review.entries.filter((entry) => entry.tier === 'depth');
    expect(cornerstone).toHaveLength(2);
    expect(starters).toHaveLength(2);
    expect(depth).toHaveLength(2);

    const average = (values: readonly number[]) =>
      values.reduce((sum, value) => sum + value, 0) / values.length;
    const cornerstoneSimilarity = average(
      cornerstone.map((entry) => entry.similarityBp),
    );
    const starterSimilarity = average(
      starters.map((entry) => entry.similarityBp),
    );
    const depthSimilarity = average(depth.map((entry) => entry.similarityBp));
    expect(cornerstoneSimilarity).toBeGreaterThan(starterSimilarity);
    expect(starterSimilarity).toBeGreaterThan(depthSimilarity);
    expect(cornerstoneSimilarity).toBeGreaterThanOrEqual(3_500);
    expect(cornerstone.every((entry) => entry.similarityBp < 9_500)).toBe(true);
    expect(cornerstone.some((entry) => entry.requiresHumanReview)).toBe(true);
  });

  it('keeps person ids stable when only the name-policy version changes', () => {
    const first = compileFictionalIdentity(snapshot(), CONFIG);
    const second = compileFictionalIdentity(snapshot(), {
      ...CONFIG,
      namePolicyVersion: 'football-name-policy-v2',
    });
    expect(second.people.map((person) => person.personId)).toEqual(
      first.people.map((person) => person.personId),
    );
  });

  it('keeps development review metadata out of the commercial content object and sorts closest echoes deterministically', () => {
    const result = compileFictionalIdentityWithReview(snapshot(), CONFIG);
    expect(JSON.stringify(result.content)).not.toContain('requiresHumanReview');
    expect(JSON.stringify(result.content)).not.toContain('similarityBp');
    expect(result.review.closestEchoes).toEqual(
      [...result.review.closestEchoes].sort(
        (a, b) =>
          b.similarityBp - a.similarityBp ||
          a.personId.localeCompare(b.personId),
      ),
    );
  });
});
