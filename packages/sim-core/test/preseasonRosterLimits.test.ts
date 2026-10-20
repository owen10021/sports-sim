import { describe, expect, it } from 'vitest';
import {
  ManifestFormatError,
  SYNTHETIC_PACKAGE_C_RULESET,
  parseTransactionRulesV1,
  requireTransactionRules,
  rosterCapacity,
  rosterLimitsForDate,
} from '../src/index';
import { entityId } from '../src/ids';

const rawTransactions = (): Record<string, any> =>
  JSON.parse(
    JSON.stringify(SYNTHETIC_PACKAGE_C_RULESET.rules.transactions),
  ) as Record<string, any>;

const withPreseasonWindows = () => {
  const raw = rawTransactions();
  const season = raw.seasonRules.find((rule: any) => rule.season === 2026)!;
  season.rosterLimitWindows = [
    {
      startDate: '2026-08-01',
      endDate: '2026-08-29',
      activeRosterLimit: 90,
      reserveRosterLimit: 20,
      practiceSquadLimit: 0,
    },
    {
      startDate: '2026-08-30',
      endDate: '2026-12-31',
      activeRosterLimit: 53,
      reserveRosterLimit: 20,
      practiceSquadLimit: 16,
    },
  ];
  return raw;
};

describe('date-aware preseason roster limits', () => {
  it('uses the 90-player camp limit on August 5 and August 29', () => {
    const tx = parseTransactionRulesV1(withPreseasonWindows(), 'transactions');

    expect(rosterLimitsForDate(tx, '2026-08-05')).toEqual({
      activeRosterLimit: 90,
      reserveRosterLimit: 20,
      practiceSquadLimit: 0,
    });
    expect(rosterLimitsForDate(tx, '2026-08-29').activeRosterLimit).toBe(90);
  });

  it('switches to the 53-player regular-season limit on August 30', () => {
    const tx = parseTransactionRulesV1(withPreseasonWindows(), 'transactions');

    expect(rosterLimitsForDate(tx, '2026-08-30')).toEqual({
      activeRosterLimit: 53,
      reserveRosterLimit: 20,
      practiceSquadLimit: 16,
    });
  });

  it('drives rosterCapacity from the effective window', () => {
    const tx = parseTransactionRulesV1(withPreseasonWindows(), 'transactions');
    const emptyRoster = { memberships: [] } as const;
    const org = entityId('org-preseason-test');

    expect(
      rosterCapacity(emptyRoster, tx, org, '2026-08-29').active.limit,
    ).toBe(90);
    expect(
      rosterCapacity(emptyRoster, tx, org, '2026-08-30').active.limit,
    ).toBe(53);
  });

  it('falls back to season-wide limits when no window covers the date', () => {
    const raw = withPreseasonWindows();
    const season = raw.seasonRules.find((rule: any) => rule.season === 2026)!;
    season.rosterLimitWindows = [season.rosterLimitWindows[0]];
    const tx = parseTransactionRulesV1(raw, 'transactions');

    expect(rosterLimitsForDate(tx, '2026-09-01')).toEqual({
      activeRosterLimit: season.activeRosterLimit,
      reserveRosterLimit: season.reserveRosterLimit,
      practiceSquadLimit: season.practiceSquadLimit,
    });
  });

  it('rejects overlapping inclusive roster-limit windows', () => {
    const raw = withPreseasonWindows();
    const season = raw.seasonRules.find((rule: any) => rule.season === 2026)!;
    season.rosterLimitWindows[0].endDate = '2026-08-30';

    expect(() => parseTransactionRulesV1(raw, 'transactions')).toThrow(
      ManifestFormatError,
    );
  });

  it('rejects windows outside their season and impossible date order', () => {
    const wrongYear = withPreseasonWindows();
    wrongYear.seasonRules.find(
      (rule: any) => rule.season === 2026,
    )!.rosterLimitWindows[0].startDate = '2025-08-01';
    expect(() => parseTransactionRulesV1(wrongYear, 'transactions')).toThrow(
      ManifestFormatError,
    );

    const reversed = withPreseasonWindows();
    const first = reversed.seasonRules.find(
      (rule: any) => rule.season === 2026,
    )!.rosterLimitWindows[0];
    first.startDate = '2026-08-20';
    first.endDate = '2026-08-10';
    expect(() => parseTransactionRulesV1(reversed, 'transactions')).toThrow(
      ManifestFormatError,
    );
  });

  it('keeps legacy transaction manifests structurally and hash compatible', () => {
    const legacyRaw = rawTransactions();
    const parsed = parseTransactionRulesV1(legacyRaw, 'transactions');
    const frozen = requireTransactionRules(SYNTHETIC_PACKAGE_C_RULESET);

    expect('rosterLimitWindows' in parsed.seasonRules[0]!).toBe(false);
    expect(parsed).toEqual(frozen);
    expect(SYNTHETIC_PACKAGE_C_RULESET.contentHash).toBe(
      '2f1affed310f6764f746395924f68d6648e8e2ccf211a6e410f9e8f3f8c75f23',
    );
  });
});
