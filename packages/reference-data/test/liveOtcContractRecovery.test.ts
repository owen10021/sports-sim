import { describe, expect, it } from 'vitest';
import { recoverLiveOtcContractEconomics } from '../src/index';

const page = ({
  type = 'Drafted',
  status = 'Active',
  years = 4,
  total = '$28,951,992',
  apy = '$7,237,998',
  guarantees = '$28,951,992',
  team = 'Cowboys',
  rows = [
    '| 2026 | 22 | $885,000 | $4,378,998 | $0 |  | $885,000 |  | **$5,263,998** | 1.6% |  | x | y |',
    '| 2027 | 23 | $1,050,000 | $4,378,998 | $1,151,000 |  | $2,201,000 |  | **$6,579,998** | 2.0% |  | x | y |',
    '| 2028 | 24 | $1,165,000 | $4,378,998 | $2,352,000 |  | $3,517,000 |  | **$7,895,998** | 2.2% |  | x | y |',
    '| 2029 | 25 | $1,280,000 | $4,378,998 | $3,553,000 |  | $4,833,000 |  | **$9,211,998** | -- |  | x | y |',
  ],
  cashYears = '|  | 2026 | 2027 | 2028 | 2029 |',
  cash = '| **Cash Due** | $18,400,992 | $2,201,000 | $3,517,000 | $4,833,000 |',
} = {}) => `
#### Current Contract

##### (${type}, signed 2026)

| Year | Age | Base Salary | Prorated Signing Bonus | Roster Bonus |  | Guaranteed Salary |  | Cap Number | Cap % |  | Dead Money & Cap Savings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |
${rows.join('\n')}

#### Cash Flows

${cashYears}
| --- | --- | --- | --- | --- |
${cash}

#### Contract History

| Team | Contract Type | Status | Year Signed | Yrs | Total | APY | Guarantees | Amount Earned | % Earned | Effective APY |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

| [${team}](https://example.test/team) | ${type} | ${status} | 2026 | ${years} | ${total} | ${apy} | ${guarantees} | $0 | 0.0% | $0 |
`;

const drafted = {
  team: 'Cowboys',
  contractType: 'Drafted',
  signedSeason: 2026,
  years: 4,
  totalValue: 28_951_992,
  averagePerYear: 7_237_998,
  guarantees: 28_951_992,
};

describe('live OTC contract recovery', () => {
  it('recovers complete season economics only when the live active contract exactly matches the frozen fingerprint', () => {
    expect(recoverLiveOtcContractEconomics(page(), drafted)).toEqual({
      status: 'recovered',
      contractTeam: 'Cowboys',
      seasonEconomics: [
        {
          season: 2026,
          team: 'Cowboys',
          baseSalary: 885_000,
          proratedBonus: 4_378_998,
          optionBonus: null,
          rosterBonus: 0,
          guaranteedSalary: 885_000,
          capNumber: 5_263_998,
          cashPaid: 18_400_992,
          workoutBonus: null,
          perGameRosterBonus: null,
          otherBonus: null,
        },
        expect.objectContaining({
          season: 2027,
          team: 'Cowboys',
          cashPaid: 2_201_000,
        }),
        expect.objectContaining({
          season: 2028,
          team: 'Cowboys',
          cashPaid: 3_517_000,
        }),
        expect.objectContaining({
          season: 2029,
          team: 'Cowboys',
          cashPaid: 4_833_000,
        }),
      ],
    });
  });

  it('supports a three-year UDFA contract with sparse bonus columns', () => {
    const markdown = page({
      type: 'UDFA',
      years: 3,
      total: '$3,110,000',
      apy: '$1,036,667',
      guarantees: '$10,000',
      team: 'Bengals',
      rows: [
        '| 2026 | 26 | $885,000 | $3,333 |  | **$888,333** | 0.3% |  | x | y |',
        '| 2027 | 27 | $1,050,000 | $3,333 |  | **$1,053,333** | 0.3% |  | x | y |',
        '| 2028 | 28 | $1,165,000 | $3,334 |  | **$1,168,334** | 0.3% |  | x | y |',
      ],
      cashYears: '|  | 2026 | 2027 | 2028 |',
      cash: '| **Cash Due** | $895,000 | $1,050,000 | $1,165,000 |',
    }).replace(
      '| Year | Age | Base Salary | Prorated Signing Bonus | Roster Bonus |  | Guaranteed Salary |  | Cap Number | Cap % |  | Dead Money & Cap Savings |',
      '| Year | Age | Base Salary | Prorated Signing Bonus |  | Cap Number | Cap % |  | Dead Money & Cap Savings |',
    );
    const result = recoverLiveOtcContractEconomics(markdown, {
      team: 'Bengals',
      contractType: 'UDFA',
      signedSeason: 2026,
      years: 3,
      totalValue: 3_110_000,
      averagePerYear: 1_036_667,
      guarantees: 10_000,
    });
    expect(result.status).toBe('recovered');
    if (result.status === 'recovered') {
      expect(result.seasonEconomics).toHaveLength(3);
      expect(result.seasonEconomics[0]).toEqual(
        expect.objectContaining({
          season: 2026,
          team: 'Bengals',
          baseSalary: 885_000,
          proratedBonus: 3_333,
          capNumber: 888_333,
          cashPaid: 895_000,
        }),
      );
    }
  });

  it('rejects a live page when the frozen contract is no longer active', () => {
    expect(
      recoverLiveOtcContractEconomics(page({ status: 'Terminated' }), drafted),
    ).toEqual({
      status: 'rejected',
      reason: 'active_contract_fingerprint_missing',
    });
  });

  it('rejects incomplete economics instead of guessing missing cash flow', () => {
    expect(
      recoverLiveOtcContractEconomics(
        page({ cash: '| **Cash Due** | | | | |' }),
        drafted,
      ),
    ).toEqual({ status: 'rejected', reason: 'season_economics_incomplete' });
  });
});
