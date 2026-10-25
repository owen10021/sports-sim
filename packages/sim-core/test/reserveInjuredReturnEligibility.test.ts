import { describe, expect, it } from 'vitest';
import type { FootballWorld } from '../src/index';
import { reserveInjuredReturnEligibility } from '../src/rosterCalendar';
import { NF, newPackageCKernel } from './support/packageCHarness';

const worldWithGames = (): FootballWorld => {
  const base = newPackageCKernel().world;
  const opponent = base.entities.find(
    (e) => e.kind === 'organization' && e.id !== NF.org,
  )!.id;
  return {
    ...base,
    football: {
      ...base.football,
      fixtures: [
        '2026-09-13',
        '2026-09-20',
        '2026-09-27',
        '2026-10-04',
        '2026-10-11',
      ].map((fixtureDate, i) => ({
        id: ('rec-ir-game-' + (i + 1)) as never,
        fixtureDate,
        homeOrganizationId: NF.org as never,
        awayOrganizationId: opponent,
        rulesProfileKey: 'nfl',
        status: 'final' as const,
        finalGameId: ('rec-ir-final-' + (i + 1)) as never,
      })),
    },
  };
};

describe('2026 Reserve/Injured return eligibility', () => {
  it('requires four completed club games after the player is placed on Reserve/Injured', () => {
    const world = worldWithGames();
    expect(
      reserveInjuredReturnEligibility(world, NF.org as never, '2026-09-14'),
    ).toEqual({ gamesElapsedSincePlacement: 4, canReturn: true });
    expect(
      reserveInjuredReturnEligibility(world, NF.org as never, '2026-09-21'),
    ).toEqual({ gamesElapsedSincePlacement: 3, canReturn: false });
  });

  it('does not count games completed before placement or games belonging only to other clubs', () => {
    const world = worldWithGames();
    const otherOnly = {
      ...world,
      football: {
        ...world.football,
        fixtures: world.football.fixtures.map((f, i) =>
          i === 4
            ? {
                ...f,
                homeOrganizationId: 'org-other-a' as never,
                awayOrganizationId: 'org-other-b' as never,
              }
            : f,
        ),
      },
    };
    expect(
      reserveInjuredReturnEligibility(otherOnly, NF.org as never, '2026-09-14'),
    ).toEqual({ gamesElapsedSincePlacement: 3, canReturn: false });
  });
});
