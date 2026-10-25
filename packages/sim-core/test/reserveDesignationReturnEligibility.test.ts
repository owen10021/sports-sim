import { describe, expect, it } from 'vitest';
import type { FootballWorld } from '../src/index';
import { reserveDesignationReturnEligibility } from '../src/rosterCalendar';
import { NF, newPackageCKernel } from './support/packageCHarness';

const withFinalGames = (count: number): FootballWorld => {
  const base = newPackageCKernel().world;
  const opponent = base.entities.find(
    (e) => e.kind === 'organization' && e.id !== NF.org,
  )!.id;
  return {
    ...base,
    football: {
      ...base.football,
      fixtures: Array.from({ length: count }, (_, i) => ({
        id: `rec-return-game-${i + 1}` as never,
        fixtureDate: `2026-09-${String(9 + i * 7).padStart(2, '0')}`,
        homeOrganizationId: NF.org as never,
        awayOrganizationId: opponent,
        rulesProfileKey: 'nfl',
        status: 'final' as const,
        finalGameId: `rec-final-game-${i + 1}` as never,
      })),
    },
  };
};

describe('2026 reserve PUP/NFI return eligibility', () => {
  it.each(['pup', 'nfi'] as const)(
    'opens practice after game two and activation after game four for Reserve/%s',
    (designation) => {
      const two = reserveDesignationReturnEligibility(
        withFinalGames(2),
        NF.org as never,
        designation,
      );
      expect(two).toEqual({
        gamesCompleted: 2,
        canBeginPractice: true,
        canActivate: false,
      });

      const four = reserveDesignationReturnEligibility(
        withFinalGames(4),
        NF.org as never,
        designation,
      );
      expect(four).toEqual({
        gamesCompleted: 4,
        canBeginPractice: true,
        canActivate: true,
      });
    },
  );

  it('stays closed before the second completed game and ignores other clubs games', () => {
    const one = withFinalGames(1);
    expect(
      reserveDesignationReturnEligibility(one, NF.org as never, 'pup'),
    ).toEqual({
      gamesCompleted: 1,
      canBeginPractice: false,
      canActivate: false,
    });

    const otherOnly = {
      ...one,
      football: {
        ...one.football,
        fixtures: one.football.fixtures.map((f) => ({
          ...f,
          homeOrganizationId: 'org-other-a' as never,
          awayOrganizationId: 'org-other-b' as never,
        })),
      },
    };
    expect(
      reserveDesignationReturnEligibility(otherOnly, NF.org as never, 'nfi')
        .gamesCompleted,
    ).toBe(0);
  });
});
