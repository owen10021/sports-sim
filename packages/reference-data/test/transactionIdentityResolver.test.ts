import { describe, expect, it } from 'vitest';
import {
  resolveTransactionParticipantIdentity,
  type TransactionIdentityAlias,
  type TransactionIdentityCandidate,
} from '../src/transactionIdentityResolver';

const candidate = (
  referencePlayerId: string,
  displayName: string,
  position: string,
  clubId?: string,
): TransactionIdentityCandidate => ({
  referencePlayerId,
  displayName,
  position,
  ...(clubId === undefined ? {} : { clubId }),
});

const alias = (
  rawName: string,
  referencePlayerId: string,
  sourceId = 'reviewed-cross-source-aliases',
): TransactionIdentityAlias => ({ rawName, referencePlayerId, sourceId });

describe('transaction participant identity resolution', () => {
  it('normalizes dotted initials and apostrophe typography only', () => {
    expect(
      resolveTransactionParticipantIdentity(
        { displayName: 'R.J. Maryland', position: 'TE' },
        [candidate('espn:4702913', 'RJ Maryland', 'TE', 'nfl-gb')],
        [],
      ),
    ).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'espn:4702913',
      resolution: 'exact_name_position',
    });

    expect(
      resolveTransactionParticipantIdentity(
        { displayName: 'Dae\u2019Quan Wright', position: 'TE' },
        [candidate('gsis:player-1', "Dae'Quan Wright", 'TE')],
        [],
      ),
    ).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'gsis:player-1',
    });
  });

  it('preserves suffix identity instead of collapsing Andre Carter II into Andre Carter', () => {
    const result = resolveTransactionParticipantIdentity(
      { displayName: 'Andre Carter II', position: 'OLB' },
      [
        candidate('gsis:older-andre', 'Andre Carter', 'DE', 'nfl-ne'),
        candidate('gsis:andre-ii', 'Andre Carter II', 'LB', 'nfl-lac'),
      ],
      [],
    );

    expect(result).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'gsis:andre-ii',
    });
  });

  it('uses compatible position to disambiguate same-name NFL players', () => {
    const result = resolveTransactionParticipantIdentity(
      { displayName: 'Tyler Moore', position: 'TE' },
      [
        candidate('espn:4683119', 'Tyler Moore', 'TE', 'nfl-ind'),
        candidate('espn:2576352', 'Tyler Moore', 'G', 'nfl-chi'),
      ],
      [],
    );

    expect(result).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'espn:4683119',
      resolution: 'exact_name_position',
    });
  });

  it('uses explicit club evidence only after exact name and position compatibility', () => {
    const result = resolveTransactionParticipantIdentity(
      { displayName: 'Omar Brown', position: 'DB', clubId: 'nfl-mia' },
      [
        candidate('gsis:miami-omar', 'Omar Brown', 'DB', 'nfl-mia'),
        candidate('gsis:baltimore-omar', 'Omar Brown', 'DB', 'nfl-bal'),
        candidate('gsis:atlanta-omar', 'Omar Brown', 'DB', 'nfl-atl'),
      ],
      [],
    );

    expect(result).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'gsis:miami-omar',
      resolution: 'exact_name_position_club',
    });
  });

  it('accepts an explicitly sourced historical position for the same stable identity', () => {
    const result = resolveTransactionParticipantIdentity(
      { displayName: 'Saahdiq Charles', position: 'G', clubId: 'nfl-car' },
      [
        {
          ...candidate('gsis:00-0036334', 'Saahdiq Charles', 'OT', 'nfl-car'),
          knownPositions: ['OL', 'G'],
        },
      ],
      [],
    );

    expect(result).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'gsis:00-0036334',
      resolution: 'exact_name_position',
    });
  });

  it('uses EDGE compatibility only for the defensive-front role family', () => {
    expect(
      resolveTransactionParticipantIdentity(
        { displayName: 'Edge Player', position: 'EDGE' },
        [candidate('player-edge', 'Edge Player', 'DE')],
        [],
      ),
    ).toMatchObject({ status: 'resolved', referencePlayerId: 'player-edge' });

    expect(
      resolveTransactionParticipantIdentity(
        { displayName: 'Edge Player', position: 'EDGE' },
        [candidate('player-edge', 'Edge Player', 'WR')],
        [],
      ),
    ).toEqual({
      status: 'unresolved',
      reason: 'no_exact_or_reviewed_alias_match',
    });
  });

  it('does not fuzzy-correct a misspelled source name without reviewed alias evidence', () => {
    expect(
      resolveTransactionParticipantIdentity(
        { displayName: 'Ainas Smith', position: 'WR', clubId: 'nfl-car' },
        [candidate('gsis:ainias', 'Ainias Smith', 'WR', 'nfl-car')],
        [],
      ),
    ).toEqual({
      status: 'unresolved',
      reason: 'no_exact_or_reviewed_alias_match',
    });
  });

  it('resolves a reviewed source typo only through an explicit sourced alias', () => {
    const result = resolveTransactionParticipantIdentity(
      { displayName: 'Jahlani Taval', position: 'LB', clubId: 'nfl-jax' },
      [candidate('espn:3124587', 'Jahlani Tavai', 'LB', 'nfl-jax')],
      [
        alias(
          'Jahlani Taval',
          'espn:3124587',
          'espn-jax-2026-08-07-cross-check',
        ),
      ],
    );

    expect(result).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'espn:3124587',
      resolution: 'reviewed_alias',
      aliasSourceId: 'espn-jax-2026-08-07-cross-check',
    });
  });

  it('does not let later club affiliation invalidate an explicitly reviewed historical alias', () => {
    const result = resolveTransactionParticipantIdentity(
      { displayName: 'Amari Harvey', position: 'CB', clubId: 'nfl-pit' },
      [candidate('espn:4432709', 'Ahmari Harvey', 'CB', 'nfl-mia')],
      [
        alias(
          'Amari Harvey',
          'espn:4432709',
          'pittsburgh-transaction-cross-check',
        ),
      ],
    );

    expect(result).toMatchObject({
      status: 'resolved',
      referencePlayerId: 'espn:4432709',
      resolution: 'reviewed_alias',
      aliasSourceId: 'pittsburgh-transaction-cross-check',
    });
  });
  it('rejects alias evidence that is blank or points at a missing candidate', () => {
    expect(() =>
      resolveTransactionParticipantIdentity(
        { displayName: 'Ainas Smith', position: 'WR' },
        [candidate('gsis:ainias', 'Ainias Smith', 'WR')],
        [alias('Ainas Smith', 'gsis:ainias', '')],
      ),
    ).toThrow(/alias sourceId/i);

    expect(() =>
      resolveTransactionParticipantIdentity(
        { displayName: 'Ainas Smith', position: 'WR' },
        [candidate('gsis:ainias', 'Ainias Smith', 'WR')],
        [alias('Ainas Smith', 'missing-player')],
      ),
    ).toThrow(/missing candidate/i);
  });

  it('returns ambiguity instead of choosing among equally supported identities', () => {
    expect(
      resolveTransactionParticipantIdentity(
        { displayName: 'Same Name', position: 'DB' },
        [
          candidate('player-b', 'Same Name', 'DB', 'nfl-b'),
          candidate('player-a', 'Same Name', 'DB', 'nfl-a'),
        ],
        [],
      ),
    ).toEqual({
      status: 'ambiguous',
      candidateReferencePlayerIds: ['player-a', 'player-b'],
      reason: 'multiple_equally_supported_candidates',
    });
  });

  it('is deterministic regardless of candidate and alias insertion order', () => {
    const candidates = [
      candidate('espn:3124587', 'Jahlani Tavai', 'LB', 'nfl-jax'),
      candidate('other', 'Different Player', 'LB', 'nfl-jax'),
    ];
    const aliases = [
      alias('Jahlani Taval', 'espn:3124587', 'source-b'),
      alias('Different Typo', 'other', 'source-a'),
    ];

    expect(
      resolveTransactionParticipantIdentity(
        { displayName: 'Jahlani Taval', position: 'LB', clubId: 'nfl-jax' },
        candidates,
        aliases,
      ),
    ).toEqual(
      resolveTransactionParticipantIdentity(
        { displayName: 'Jahlani Taval', position: 'LB', clubId: 'nfl-jax' },
        [...candidates].reverse(),
        [...aliases].reverse(),
      ),
    );
  });
});
