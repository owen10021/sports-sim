import { describe, expect, it } from 'vitest';
import rosterAnchor from '../data/2026-preseason/roster-anchor-2026-08-15.json';
import datedTransactions from '../data/2026-preseason/transactions-2026-08-06-to-15.json';
import identityReview from '../data/2026-preseason/transaction-identity-review.json';
import cutoffRecovery from '../data/2026-preseason/cutoff-membership-recovery.json';
import preCutoffTransactions from '../data/2026-preseason/transactions-2026-01-01-to-08-05.json';
import { reconstructPreseasonMembership } from '../src/preseasonAcquisition';

const reconstructed = () =>
  reconstructPreseasonMembership(
    rosterAnchor,
    datedTransactions,
    identityReview,
    {
      cutoffRecovery,
      preCutoffTransactions,
    },
  );

describe('August 5 production roster designation receipt', () => {
  it('pins the exact reconstructed cutoff status cohort', () => {
    const receipt = reconstructed();
    const counts = Object.fromEntries(
      ['active', 'reserve', 'pup', 'nfi', 'exempt'].map((status) => [
        status,
        receipt.replay.memberships.filter(
          (membership) => membership.status === status,
        ).length,
      ]),
    );

    expect(receipt.replay.memberships).toHaveLength(2927);
    expect(counts).toEqual({
      active: 2841,
      reserve: 49,
      pup: 5,
      nfi: 4,
      exempt: 28,
    });
  });

  it('proves every reconstructed exempt membership originates from nflverse E14 international-player exemption', () => {
    const receipt = reconstructed();
    const anchorByPlayer = new Map(
      rosterAnchor.players.map((player) => [player.referencePlayerId, player]),
    );
    const exempt = receipt.replay.memberships.filter(
      (membership) => membership.status === 'exempt',
    );

    expect(exempt).toHaveLength(28);
    expect(
      exempt.map((membership) => ({
        playerId: membership.playerId,
        rawStatus: anchorByPlayer.get(membership.playerId)?.rawStatus,
        rawStatusDescriptionAbbr: anchorByPlayer.get(membership.playerId)
          ?.rawStatusDescriptionAbbr,
      })),
    ).toSatisfy(
      (
        rows: readonly {
          rawStatus?: string;
          rawStatusDescriptionAbbr?: string;
        }[],
      ) =>
        rows.every(
          (row) =>
            row.rawStatus === 'E14' && row.rawStatusDescriptionAbbr === 'E14',
        ),
    );
  });
});
