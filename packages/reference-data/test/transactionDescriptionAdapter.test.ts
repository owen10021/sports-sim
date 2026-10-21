import { describe, expect, it } from 'vitest';
import {
  parseRosterTransactionClause,
  splitRosterTransactionDescription,
} from '../src/transactionDescriptionAdapter';

describe('dated roster transaction description adapter', () => {
  it('splits only at a new roster-action verb, not initials such as K.J. or D.J.', () => {
    expect(
      splitRosterTransactionDescription(
        'Signed CB Eli Apple, RB Zamir White and DE Xavier Thomas. Waived LB Junior Bergen and WR Jack Bouwmeester and DE K.J. Henry (injured).',
      ),
    ).toEqual([
      'Signed CB Eli Apple, RB Zamir White and DE Xavier Thomas',
      'Waived LB Junior Bergen and WR Jack Bouwmeester and DE K.J. Henry (injured)',
    ]);
  });

  it('parses a same-position multi-player signing as separate atomic participants', () => {
    expect(
      parseRosterTransactionClause('Signed DBs Ugo Amadi and Sam Webb'),
    ).toMatchObject({
      kind: 'membership_change',
      action: 'sign',
      participants: [
        { displayName: 'Ugo Amadi', position: 'DB' },
        { displayName: 'Sam Webb', position: 'DB' },
      ],
      before: null,
      after: { club: 'source_team', status: 'active' },
    });
  });

  it('parses mixed-position signings without losing the per-player positions', () => {
    expect(
      parseRosterTransactionClause(
        "Signed DT David Blay Jr., RB Ja'Quinden Jackson and OLB Tarron Jackson",
      ),
    ).toMatchObject({
      action: 'sign',
      participants: [
        { displayName: 'David Blay Jr.', position: 'DT' },
        { displayName: "Ja'Quinden Jackson", position: 'RB' },
        { displayName: 'Tarron Jackson', position: 'OLB' },
      ],
    });
  });

  it('distinguishes ordinary waiver, injured waiver, and IR settlement release semantics', () => {
    expect(
      parseRosterTransactionClause('Waived/injured WR Kyron Hudson'),
    ).toMatchObject({
      action: 'waive',
      before: { club: 'source_team', status: 'active' },
      after: null,
    });
    expect(
      parseRosterTransactionClause(
        'Waived OT Jack Nelson with an injury settlement',
      ),
    ).toMatchObject({
      action: 'waive',
      before: { club: 'source_team', status: 'active' },
      after: null,
    });
    expect(
      parseRosterTransactionClause(
        'Released TE Luke Lachey from injured reserve with a settlement',
      ),
    ).toMatchObject({
      action: 'release_from_reserve',
      before: { club: 'source_team', status: 'reserve' },
      after: null,
    });
  });

  it('parses placement and reversion to injured reserve as different before states', () => {
    expect(
      parseRosterTransactionClause(
        'Placed QB Skylar Thompson on injured reserve',
      ),
    ).toMatchObject({
      action: 'place_reserve',
      before: { club: 'source_team', status: 'active' },
      after: { club: 'source_team', status: 'reserve' },
    });
    expect(
      parseRosterTransactionClause(
        "Reverted DB De'Shawn Rucker to injured reserve after clearing waivers",
      ),
    ).toMatchObject({
      action: 'revert_reserve',
      before: null,
      after: { club: 'source_team', status: 'reserve' },
    });
  });

  it('parses claim and activation state transitions', () => {
    expect(
      parseRosterTransactionClause(
        "Claimed TE Dae'Quan Wright off waivers from Philadelphia",
      ),
    ).toMatchObject({
      action: 'claim',
      before: null,
      after: { club: 'source_team', status: 'active' },
    });
    expect(
      parseRosterTransactionClause(
        'Reinstated S Nick Emmanwori from the active/PUP list',
      ),
    ).toMatchObject({
      action: 'activate',
      before: { club: 'source_team', status: 'pup' },
      after: { club: 'source_team', status: 'active' },
    });
    expect(
      parseRosterTransactionClause(
        'Activated WR Jaylin Noel from the NFI list',
      ),
    ).toMatchObject({
      action: 'activate',
      before: { club: 'source_team', status: 'nfi' },
      after: { club: 'source_team', status: 'active' },
    });
  });

  it('parses the preseason trade destination without treating draft-pick prose as a player', () => {
    expect(
      parseRosterTransactionClause(
        'Traded OL Caedan Wallace and a 2029 seventh-round draft pick to Miami in exchange for a 2028 sixth-round draft pick',
      ),
    ).toMatchObject({
      action: 'trade',
      participants: [{ displayName: 'Caedan Wallace', position: 'OL' }],
      before: { club: 'source_team', status: 'active' },
      after: {
        club: 'named_destination',
        status: 'active',
        destinationTeam: 'Miami',
      },
    });
  });

  it('treats contract extensions as membership-neutral instead of fake signings', () => {
    expect(
      parseRosterTransactionClause(
        'Signed G Peter Skoronski to a multi-year contract extension',
      ),
    ).toEqual({
      kind: 'membership_unchanged',
      rawClause: 'Signed G Peter Skoronski to a multi-year contract extension',
      reason: 'contract_extension',
    });
  });

  it('covers the remaining observed Aug. 6-14 position and reserve-language variants', () => {
    expect(
      parseRosterTransactionClause(
        'Reinstated RT Jawaan Taylor from the active/PUP list',
      ),
    ).toMatchObject({
      action: 'activate',
      participants: [{ displayName: 'Jawaan Taylor', position: 'RT' }],
      before: { club: 'source_team', status: 'pup' },
      after: { club: 'source_team', status: 'active' },
    });
    expect(
      parseRosterTransactionClause('Reverted DB Omar Brown to injured reserve'),
    ).toMatchObject({
      action: 'revert_reserve',
      participants: [{ displayName: 'Omar Brown', position: 'DB' }],
      before: null,
      after: { club: 'source_team', status: 'reserve' },
    });
    expect(
      parseRosterTransactionClause(
        'Signed T/G Jack Conley and CB Jeadyn Lukus to contracts',
      ),
    ).toMatchObject({
      action: 'sign',
      participants: [
        { displayName: 'Jack Conley', position: 'OL' },
        { displayName: 'Jeadyn Lukus', position: 'CB' },
      ],
    });
  });
  it('normalizes the observed off-waives typo without swallowing source-team prose into player names', () => {
    expect(
      parseRosterTransactionClause(
        'Claimed WR Colton Dowell off waives from San Francisco and TE Lance Mason off waivers from Seattle',
      ),
    ).toMatchObject({
      action: 'claim',
      participants: [
        { displayName: 'Colton Dowell', position: 'WR' },
        { displayName: 'Lance Mason', position: 'TE' },
      ],
      before: null,
      after: { club: 'source_team', status: 'active' },
    });
  });
  it('fails closed on unsupported wording instead of inventing roster semantics', () => {
    expect(
      parseRosterTransactionClause(
        'Designated QB Example Player for something new',
      ),
    ).toEqual({
      kind: 'unsupported',
      rawClause: 'Designated QB Example Player for something new',
      reason: 'unsupported_transaction_language',
    });
  });
});
