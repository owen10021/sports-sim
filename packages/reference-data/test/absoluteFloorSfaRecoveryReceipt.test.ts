import { describe, expect, it } from 'vitest';
import receipt from '../data/2026-preseason/absolute-floor-sfa-recovery.json';

describe('frozen absolute-floor SFA recovery receipt', () => {
  it('pins Haggai to the exact Aug. 5 Tampa Bay universe and July active contract', () => {
    expect(receipt).toMatchObject({
      version: 1,
      cutoff: '2026-08-05T23:59:59-04:00',
      transform: '2026_absolute_floor_minimum_sfa',
      summary: { targetCount: 1, recoveredCount: 1, rejectedCount: 0 },
    });
    expect(receipt.results).toHaveLength(1);
    expect(receipt.results[0]).toMatchObject({
      referencePlayerId: 'gsis:00-0037041',
      displayName: 'Haggai Chisom Ndubuisi',
      referenceClubId: 'nfl-tb',
      membershipAtCutoff: { clubId: 'nfl-tb' },
      contractFingerprint: {
        team: 'Buccaneers',
        contractType: 'SFA',
        signedSeason: 2026,
        years: 1,
        totalValue: 885_000,
        averagePerYear: 885_000,
        guarantees: 0,
        otcId: 10045,
      },
    });
  });

  it('pins the pre-cutoff PUP/waiver/reversion chain without asserting a credited-season count', () => {
    const row = receipt.results[0]!;
    expect(row).not.toHaveProperty('creditedSeasonsAtCutoff');
    expect(
      row.preCutoffTransactions.map((event) => event.transactionRecordId),
    ).toEqual([
      'espn:49255dc2bec40d07e21e8c90',
      'espn:dfa610ee1c71916463502a5f',
      'espn:0e0b4b667179ab2614d4c101',
      'espn:83b0d28fba5d9a0420a94703',
    ]);
    expect(row.preCutoffTransactions.at(-1)?.description).toMatch(/PUP list/i);
  });

  it('freezes the exact absolute-floor economics', () => {
    expect(receipt.results[0]?.seasonEconomics).toEqual([
      {
        season: 2026,
        team: 'Buccaneers',
        baseSalary: 885_000,
        proratedBonus: 0,
        optionBonus: 0,
        rosterBonus: 0,
        guaranteedSalary: 0,
        capNumber: 885_000,
        cashPaid: 885_000,
        workoutBonus: 0,
        perGameRosterBonus: 0,
        otherBonus: 0,
      },
    ]);
  });
});
