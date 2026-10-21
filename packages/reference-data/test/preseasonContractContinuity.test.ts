import { describe, expect, it } from 'vitest';
import { isContractNeutralActivePupActivation } from '../src/index';

const transition = (
  beforeStatus: string | null,
  afterStatus: string | null,
  beforeClub: string | null = 'source_team',
  afterClub: string | null = 'source_team',
) => ({
  before:
    beforeStatus === null || beforeClub === null
      ? null
      : { club: beforeClub, status: beforeStatus },
  after:
    afterStatus === null || afterClub === null
      ? null
      : { club: afterClub, status: afterStatus },
});

describe('preseason contract continuity', () => {
  it('recognizes only a same-club Active/PUP activation as contract-neutral', () => {
    expect(
      isContractNeutralActivePupActivation([transition('pup', 'active')]),
    ).toBe(true);
  });

  it.each([
    ['NFI activation', [transition('nfi', 'active')]],
    ['injured-reserve placement', [transition('active', 'reserve')]],
    ['release', [transition('active', null, 'source_team', null)]],
    ['signing', [transition(null, 'active', null, 'source_team')]],
    ['club change', [transition('pup', 'active', 'other_team', 'source_team')]],
    [
      'PUP activation plus another membership event',
      [transition('pup', 'active'), transition('active', 'reserve')],
    ],
    ['no transaction evidence', []],
  ])('rejects %s as insufficient continuity evidence', (_label, events) => {
    expect(isContractNeutralActivePupActivation(events)).toBe(false);
  });
});
