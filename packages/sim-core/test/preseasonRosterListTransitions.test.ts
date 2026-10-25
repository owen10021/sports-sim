import { describe, expect, it } from 'vitest';
import {
  ManifestFormatError,
  SYNTHETIC_PACKAGE_C_RULESET,
  parseTransactionRulesV1,
  rosterDesignationPolicyForDate,
} from '../src/index';

const rawTransactions = (): Record<string, any> =>
  JSON.parse(
    JSON.stringify(SYNTHETIC_PACKAGE_C_RULESET.rules.transactions),
  ) as Record<string, any>;

const with2026DesignationPolicy = () => {
  const raw = rawTransactions();
  const season = raw.seasonRules.find((row: any) => row.season === 2026)!;
  season.rosterDesignationPolicy = {
    version: 'nfl_2026_preseason_designations_v1',
    finalReductionDate: '2026-08-30',
  };
  return raw;
};

describe('2026 preseason roster designation transition policy', () => {
  it('parses the exact 2026 final-reduction policy and resolves it by date', () => {
    const tx = parseTransactionRulesV1(
      with2026DesignationPolicy(),
      'transactions',
    );
    const season = tx.seasonRules.find((row) => row.season === 2026)!;

    expect(season.rosterDesignationPolicy).toEqual({
      version: 'nfl_2026_preseason_designations_v1',
      finalReductionDate: '2026-08-30',
    });
    expect(rosterDesignationPolicyForDate(tx, '2026-08-30')).toEqual(
      season.rosterDesignationPolicy,
    );
  });

  it('rejects a wrong policy version or final-reduction date', () => {
    const wrongVersion = with2026DesignationPolicy();
    wrongVersion.seasonRules.find(
      (row: any) => row.season === 2026,
    )!.rosterDesignationPolicy.version = 'other';
    expect(() => parseTransactionRulesV1(wrongVersion, 'transactions')).toThrow(
      ManifestFormatError,
    );

    const wrongDate = with2026DesignationPolicy();
    wrongDate.seasonRules.find(
      (row: any) => row.season === 2026,
    )!.rosterDesignationPolicy.finalReductionDate = '2026-08-29';
    expect(() => parseTransactionRulesV1(wrongDate, 'transactions')).toThrow(
      ManifestFormatError,
    );
  });

  it('keeps legacy season rules structurally unchanged when the policy is omitted', () => {
    const tx = parseTransactionRulesV1(rawTransactions(), 'transactions');
    const season = tx.seasonRules.find((row) => row.season === 2026)!;

    expect('rosterDesignationPolicy' in season).toBe(false);
    expect(rosterDesignationPolicyForDate(tx, '2026-08-05')).toBeUndefined();
  });
});
