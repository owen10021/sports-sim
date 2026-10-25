import { describe, expect, it } from 'vitest';
import { entityId, recordId } from '../src/ids';
import { reserveDesignationPracticeWindow } from '../src/rosterCalendar';
import type { FootballWorld } from '../src/world';

const org = entityId('organization-test');
const other = entityId('organization-other');

const worldWithFinals = (games: number): Pick<FootballWorld, 'football'> => ({
  football: {
    fixtures: Array.from({ length: games }, (_, i) => ({
      id: recordId(`fixture-${i}`),
      fixtureDate: `2026-09-${String(10 + i).padStart(2, '0')}`,
      homeOrganizationId: org,
      awayOrganizationId: other,
      rulesProfileKey: 'nfl-2026',
      status: 'final',
      finalGameId: recordId(`game-${i}`),
    })) as FootballWorld['football']['fixtures'],
  } as FootballWorld['football'],
});

describe('2026 Reserve/PUP and Reserve/NFI practice window', () => {
  it('cannot open before the club completes game two', () => {
    expect(
      reserveDesignationPracticeWindow(
        worldWithFinals(1),
        org,
        'pup',
        '2026-09-20',
      ),
    ).toMatchObject({
      canBeginPractice: false,
      practiceDeadline: null,
      windowExpired: false,
    });
  });

  it('opens after game two and gives exactly 21 calendar days when practice begins', () => {
    expect(
      reserveDesignationPracticeWindow(
        worldWithFinals(2),
        org,
        'nfi',
        '2026-09-20',
      ),
    ).toMatchObject({
      canBeginPractice: true,
      practiceDeadline: '2026-10-10',
      windowExpired: false,
    });
  });

  it('marks the window expired after the 21st day without changing the four-game activation gate', () => {
    expect(
      reserveDesignationPracticeWindow(
        worldWithFinals(4),
        org,
        'pup',
        '2026-09-20',
        '2026-10-11',
      ),
    ).toEqual({
      gamesCompleted: 4,
      canBeginPractice: true,
      canActivate: true,
      practiceDeadline: '2026-10-10',
      windowExpired: true,
      canActivateWithinWindow: false,
    });
  });
});
