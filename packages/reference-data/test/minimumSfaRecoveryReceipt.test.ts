import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/minimum-sfa-recovery.json';

const ZERO_CS_MINIMUM = 885_000;

describe('frozen preseason minimum-SFA recovery receipt', () => {
  it('pins Walthall to the exact Aug. 5 Jets universe with first-season provenance', () => {
    expect(receipt).toMatchObject({
      version: 1,
      cutoff: '2026-08-05T23:59:59-04:00',
      transform: '2026_first_season_zero_cs_minimum_sfa',
      summary: { targetCount: 1, recoveredCount: 1, rejectedCount: 0 },
    });
    expect(receipt.results).toHaveLength(1);
    expect(receipt.results[0]).toMatchObject({
      referencePlayerId: 'gsis:00-0041311',
      displayName: 'Jalen Walthall',
      referenceClubId: 'nfl-nyj',
      leagueEntrySeason: 2026,
      creditedSeasonsAtCutoff: 0,
      membershipAtCutoff: { clubId: 'nfl-nyj' },
      contractFingerprint: {
        team: 'Jets',
        contractType: 'SFA',
        signedSeason: 2026,
        years: 1,
        totalValue: ZERO_CS_MINIMUM,
        averagePerYear: ZERO_CS_MINIMUM,
        guarantees: 0,
        otcId: 13508,
      },
    });
  });

  it('pins the pre-cutoff transaction evidence that proves 2026 entry and Jets IR membership', () => {
    const row = receipt.results[0]!;
    expect(
      row.preCutoffTransactions.map((event) => event.transactionRecordId),
    ).toEqual([
      'espn:71037d6598381704c6a20619',
      'espn:4659be45f67e22e36d5046f8',
      'espn:3f94b68e00b468554490c0cb',
    ]);
    expect(row.preCutoffTransactions[0]?.description).toMatch(
      /UDFA contracts/i,
    );
    expect(row.preCutoffTransactions[2]?.description).toMatch(
      /injured reserve/i,
    );
  });

  it('freezes the exact minimum contract economics with no residual bonus dollars', () => {
    expect(receipt.results[0]?.seasonEconomics).toEqual([
      {
        season: 2026,
        team: 'Jets',
        baseSalary: ZERO_CS_MINIMUM,
        proratedBonus: 0,
        optionBonus: 0,
        rosterBonus: 0,
        guaranteedSalary: 0,
        capNumber: ZERO_CS_MINIMUM,
        cashPaid: ZERO_CS_MINIMUM,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
      },
    ]);
  });
});
