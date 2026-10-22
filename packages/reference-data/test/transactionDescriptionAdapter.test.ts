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
  it('strips a shared injury-settlement suffix from the final waived participant', () => {
    expect(
      parseRosterTransactionClause(
        'Waived DBs K.C. Eziomume, Gervarrius Owens and WR Kyron Hudson with injury settlements',
      ),
    ).toMatchObject({
      action: 'waive',
      participants: [
        { displayName: 'K.C. Eziomume', position: 'DB' },
        { displayName: 'Gervarrius Owens', position: 'DB' },
        { displayName: 'Kyron Hudson', position: 'WR' },
      ],
      before: { club: 'source_team', status: 'active' },
      after: null,
    });
  });

  it('treats a waiver from injured reserve with settlement as removal from reserve', () => {
    expect(
      parseRosterTransactionClause(
        'Waived T Andrew Rupcich from injured reserve with a settlement',
      ),
    ).toMatchObject({
      action: 'release_from_reserve',
      participants: [{ displayName: 'Andrew Rupcich', position: 'T' }],
      before: { club: 'source_team', status: 'reserve' },
      after: null,
    });
  });

  it('treats an injury-settlement waiver from injured reserve as reserve removal', () => {
    expect(
      parseRosterTransactionClause(
        'Waived DB Dontae Manning from injured reserve with an injury settlement',
      ),
    ).toMatchObject({
      action: 'release_from_reserve',
      participants: [{ displayName: 'Dontae Manning', position: 'DB' }],
      before: { club: 'source_team', status: 'reserve' },
      after: null,
    });
  });

  it('fails closed when one waiver clause mixes reserve and active before-states', () => {
    expect(
      parseRosterTransactionClause(
        "Waived CB Tyron Herring from injured reserve and TE Dae'Quan Wright",
      ),
    ).toMatchObject({
      kind: 'unsupported',
      reason: 'unsupported_transaction_language',
    });
  });

  it('strips abbreviated source-team prose from every participant in a multi-player claim', () => {
    expect(
      parseRosterTransactionClause(
        'Claimed LB Yasir Abdullah off waivers from Jacksonville, OLB Jared Ivey from Seattle and T Cameron Williams from Philadelphia',
      ),
    ).toMatchObject({
      action: 'claim',
      participants: [
        { displayName: 'Yasir Abdullah', position: 'LB' },
        { displayName: 'Jared Ivey', position: 'OLB' },
        { displayName: 'Cameron Williams', position: 'T' },
      ],
    });
  });

  it('splits acquired trade prose away from the preceding signing', () => {
    expect(
      splitRosterTransactionDescription(
        'Signed DE Viliami Fehoko. Acquired LB Deion Jones from New Orleans in exchange for RB Zamir White.',
      ),
    ).toEqual([
      'Signed DE Viliami Fehoko',
      'Acquired LB Deion Jones from New Orleans in exchange for RB Zamir White',
    ]);
  });

  it('parses EDGE as its own observed position token instead of attaching it to the prior group', () => {
    expect(
      parseRosterTransactionClause(
        'Waived T Kevin Cline, EDGE Seth Coleman-Lyles and TE Ethan Conner',
      ),
    ).toMatchObject({
      participants: [
        { displayName: 'Kevin Cline', position: 'T' },
        { displayName: 'Seth Coleman-Lyles', position: 'EDGE' },
        { displayName: 'Ethan Conner', position: 'TE' },
      ],
    });
  });

  it('parses practice-squad sign, release, and promotion transitions', () => {
    expect(
      parseRosterTransactionClause(
        'Signed QB Kedon Slovis to the practice squad',
      ),
    ).toMatchObject({
      action: 'sign_practice_squad',
      participants: [{ displayName: 'Kedon Slovis', position: 'QB' }],
      before: null,
      after: { club: 'source_team', status: 'practice_squad' },
    });
    expect(
      parseRosterTransactionClause(
        'Released TE Marshall Lang from the practice squad',
      ),
    ).toMatchObject({
      action: 'release_practice_squad',
      participants: [{ displayName: 'Marshall Lang', position: 'TE' }],
      before: { club: 'source_team', status: 'practice_squad' },
      after: null,
    });
    expect(
      parseRosterTransactionClause(
        'Signed LB Josh Woods from the practice squad to the active roster',
      ),
    ).toMatchObject({
      action: 'promote_practice_squad',
      participants: [{ displayName: 'Josh Woods', position: 'LB' }],
      before: { club: 'source_team', status: 'practice_squad' },
      after: { club: 'source_team', status: 'active' },
    });
  });

  it('applies a trailing practice-squad phrase to a mixed-position signing group', () => {
    expect(
      parseRosterTransactionClause(
        'Signed DL Jared Harrison-Hunte and OL Vershon Lee to the practice squad',
      ),
    ).toMatchObject({
      action: 'sign_practice_squad',
      participants: [
        { displayName: 'Jared Harrison-Hunte', position: 'DL' },
        { displayName: 'Vershon Lee', position: 'OL' },
      ],
      after: { club: 'source_team', status: 'practice_squad' },
    });
  });

  it('parses practice-squad injured-list placement without collapsing it into active reserve', () => {
    expect(
      parseRosterTransactionClause(
        'Placed DT Tyreak Sapp on the practice squad/injured list',
      ),
    ).toMatchObject({
      action: 'place_practice_squad_reserve',
      participants: [{ displayName: 'Tyreak Sapp', position: 'DT' }],
      before: { club: 'source_team', status: 'practice_squad' },
      after: { club: 'source_team', status: 'practice_squad_reserve' },
    });
  });

  it('treats a re-signing to the practice squad as a membership change', () => {
    expect(
      parseRosterTransactionClause(
        "Re-signed S D'Anthony Bell to the practice squad",
      ),
    ).toMatchObject({
      action: 'sign_practice_squad',
      participants: [{ displayName: "D'Anthony Bell", position: 'S' }],
      before: null,
      after: { club: 'source_team', status: 'practice_squad' },
    });
  });

  it('covers the observed cutdown reserve/PUP wording variants', () => {
    expect(
      parseRosterTransactionClause(
        'Reverted DB Ethan Robinson to injured reserve after he cleared waivers',
      ),
    ).toMatchObject({
      action: 'revert_reserve',
      participants: [{ displayName: 'Ethan Robinson', position: 'DB' }],
      after: { club: 'source_team', status: 'reserve' },
    });
    expect(
      parseRosterTransactionClause(
        'Reinstated DT B.J. Hill from the physically unable to perform list',
      ),
    ).toMatchObject({
      action: 'activate',
      participants: [{ displayName: 'B.J. Hill', position: 'DT' }],
      before: { club: 'source_team', status: 'pup' },
      after: { club: 'source_team', status: 'active' },
    });
  });

  it('parses generic traded and acquired player movement without requiring draft-pick boilerplate', () => {
    expect(
      parseRosterTransactionClause(
        'Traded RB Corey Kiner to New England for a 2028 seventh-round pick',
      ),
    ).toMatchObject({
      action: 'trade',
      participants: [{ displayName: 'Corey Kiner', position: 'RB' }],
      before: { club: 'source_team', status: 'active' },
      after: {
        club: 'named_destination',
        status: 'active',
        destinationTeam: 'New England',
      },
    });
    expect(
      parseRosterTransactionClause(
        'Acquired OL Daniel Faalele from the New York Giants in exchange for a 2027 sixth-round draft pick',
      ),
    ).toMatchObject({
      action: 'trade',
      participants: [{ displayName: 'Daniel Faalele', position: 'OL' }],
      before: {
        club: 'named_destination',
        status: 'active',
        destinationTeam: 'the New York Giants',
      },
      after: { club: 'source_team', status: 'active' },
    });
  });

  it('recognizes NT and claim-source shorthand in cutdown transactions', () => {
    expect(
      parseRosterTransactionClause('Waived NT Kelvin Gilliam'),
    ).toMatchObject({
      participants: [{ displayName: 'Kelvin Gilliam', position: 'NT' }],
    });
    expect(
      parseRosterTransactionClause(
        'Claimed DBs Julius Wood from Dallas, Marcellas Dial from New England and Reese Taylor from Denver',
      ),
    ).toMatchObject({
      action: 'claim',
      participants: [
        { displayName: 'Julius Wood', position: 'DB' },
        { displayName: 'Marcellas Dial', position: 'DB' },
        { displayName: 'Reese Taylor', position: 'DB' },
      ],
    });
  });

  it('treats agreed-to extension prose as membership-neutral', () => {
    expect(
      parseRosterTransactionClause(
        'Agreed to terms with DT Keeanu Benton on a four-year contract extension',
      ),
    ).toEqual({
      kind: 'membership_unchanged',
      rawClause:
        'Agreed to terms with DT Keeanu Benton on a four-year contract extension',
      reason: 'contract_extension',
    });
  });

  it('parses exempt-list placements as membership status changes', () => {
    expect(
      parseRosterTransactionClause(
        'Placed CB Ceyair Wright on the exempt/left list',
      ),
    ).toMatchObject({
      action: 'place_exempt',
      participants: [{ displayName: 'Ceyair Wright', position: 'CB' }],
      before: { club: 'source_team', status: 'active' },
      after: { club: 'source_team', status: 'exempt' },
    });
    expect(
      parseRosterTransactionClause(
        'Placed RB Josh Jacobs on the commissioner exempt list',
      ),
    ).toMatchObject({
      action: 'place_exempt',
      participants: [{ displayName: 'Josh Jacobs', position: 'RB' }],
      after: { club: 'source_team', status: 'exempt' },
    });
  });

  it('parses a player-only trade without requiring compensation prose', () => {
    expect(
      parseRosterTransactionClause('Traded DT Basil Okoye to New York Giants'),
    ).toMatchObject({
      action: 'trade',
      participants: [{ displayName: 'Basil Okoye', position: 'DT' }],
      before: { club: 'source_team', status: 'active' },
      after: {
        club: 'named_destination',
        status: 'active',
        destinationTeam: 'New York Giants',
      },
    });
  });

  it('extracts the outgoing player when a club acquired only a pick in exchange', () => {
    expect(
      parseRosterTransactionClause(
        'Acquired a 2028 sixth-round draft pick from Miami in exchange for QB Kyle McCord',
      ),
    ).toMatchObject({
      action: 'trade',
      participants: [{ displayName: 'Kyle McCord', position: 'QB' }],
      before: { club: 'source_team', status: 'active' },
      after: {
        club: 'named_destination',
        status: 'active',
        destinationTeam: 'Miami',
      },
    });
    expect(
      parseRosterTransactionClause(
        'Acquired a 2028 sixth-round draft pick from Arizona Cardinals for TE Hunter Long and a 2028 seventh-round draft pick',
      ),
    ).toMatchObject({
      participants: [{ displayName: 'Hunter Long', position: 'TE' }],
      after: {
        club: 'named_destination',
        destinationTeam: 'Arizona Cardinals',
      },
    });
  });

  it('fails closed when a trade clause moves players in both directions', () => {
    expect(
      parseRosterTransactionClause(
        'Acquired S Jaylen Reed and a 2028 seventh-round draft pick from Houston in exchange for WR Kayshon Boutte',
      ),
    ).toMatchObject({
      kind: 'unsupported',
      reason: 'unsupported_transaction_language',
    });
    expect(
      parseRosterTransactionClause(
        'Acquired LB Deion Jones from New Orleans in exchange for RB Zamir White',
      ),
    ).toMatchObject({
      kind: 'unsupported',
      reason: 'unsupported_transaction_language',
    });
  });

  it('parses an incoming player plus a draft pick when compensation has no player', () => {
    expect(
      parseRosterTransactionClause(
        'Acquired TE Hunter Long and a 2028 seventh-round draft pick from Jacksonville in exchange for a 2028 sixth-round draft pick',
      ),
    ).toMatchObject({
      action: 'trade',
      participants: [{ displayName: 'Hunter Long', position: 'TE' }],
      before: {
        club: 'named_destination',
        destinationTeam: 'Jacksonville',
      },
      after: { club: 'source_team', status: 'active' },
    });
  });

  it('parses injured-reserve placement designated for return as reserve membership', () => {
    expect(
      parseRosterTransactionClause(
        "Placed G Brian Parker II and CB Ja'Sir Taylor on injured reserve, designated for return",
      ),
    ).toMatchObject({
      action: 'place_reserve',
      participants: [
        { displayName: 'Brian Parker II', position: 'G' },
        { displayName: "Ja'Sir Taylor", position: 'CB' },
      ],
      after: { club: 'source_team', status: 'reserve' },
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
