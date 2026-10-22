import { describe, expect, it } from 'vitest';
import {
  auditPreseasonContractAcquisition,
  auditPreseasonContractAcquisitionBatch,
  type PreseasonContractAcquisitionCandidate,
} from '../src/index';

const row = (
  season: number,
  overrides: Partial<
    PreseasonContractAcquisitionCandidate['seasonEconomics'][number]
  > = {},
) => ({
  season,
  team: 'Lions',
  baseSalary: 1_215_000,
  proratedBonus: 0,
  optionBonus: 0,
  rosterBonus: 0,
  guaranteedSalary: 0,
  capNumber: 1_215_000,
  cashPaid: 1_215_000,
  workoutBonus: 0,
  perGameRosterBonus: 0,
  otherBonus: 0,
  ...overrides,
});

const candidate = (
  overrides: Partial<PreseasonContractAcquisitionCandidate> = {},
): PreseasonContractAcquisitionCandidate => ({
  referencePlayerId: 'gsis:player-1',
  referenceClubId: 'nfl-det',
  sourceResolution: 'resolved',
  postCutoffRosterTouched: false,
  activeContractTeams: ['DET/ATL'],
  guaranteeAllocationStatus: 'resolved',
  seasonEconomics: [row(2026)],
  ...overrides,
});

describe('preseason contract acquisition audit', () => {
  it('marks a stable same-club ordinary contract ready for the representability audit', () => {
    expect(auditPreseasonContractAcquisition(candidate())).toEqual({
      referencePlayerId: 'gsis:player-1',
      status: 'ready',
      reasons: [],
    });
  });

  it.each([
    [
      'historical_contract_source_missing',
      {
        sourceResolution: 'missing',
        activeContractTeams: [],
        seasonEconomics: [],
      },
    ],
    [
      'post_cutoff_contract_state_requires_rewind',
      { postCutoffRosterTouched: true },
    ],
    ['active_contract_club_mismatch', { activeContractTeams: ['Packers'] }],
    ['current_season_economics_missing', { seasonEconomics: [row(2027)] }],
  ] as const)(
    'fails closed with %s before contract representability is attempted',
    (code, overrides) => {
      const result = auditPreseasonContractAcquisition(candidate(overrides));
      expect(result.status).toBe('source_blocked');
      expect(result.reasons.map((reason) => reason.code)).toEqual([code]);
    },
  );

  it('does not demand a contract rewind when post-cutoff roster activity is proven contract-neutral', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({
        postCutoffRosterTouched: true,
        postCutoffContractStatePreserved: true,
      } as Partial<PreseasonContractAcquisitionCandidate> & {
        postCutoffContractStatePreserved: boolean;
      }),
    );
    expect(result.status).toBe('ready');
    expect(result.reasons).toEqual([]);
  });

  it('fails closed when aggregate guarantee dollars are known but their salary-year allocation is not', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({ guaranteeAllocationStatus: 'unresolved' }),
    );
    expect(result.status).toBe('source_blocked');
    expect(result.reasons.map((reason) => reason.code)).toEqual([
      'guarantee_allocation_unresolved',
    ]);
  });

  it('fails closed on multiple same-club current-season rows and incomplete material economics', () => {
    const ambiguous = auditPreseasonContractAcquisition(
      candidate({
        seasonEconomics: [row(2026), row(2026, { baseSalary: 1_300_000 })],
      }),
    );
    expect(ambiguous.status).toBe('source_blocked');
    expect(ambiguous.reasons.map((reason) => reason.code)).toEqual([
      'ambiguous_current_season_economics',
    ]);

    const incomplete = auditPreseasonContractAcquisition(
      candidate({ seasonEconomics: [row(2026, { capNumber: null })] }),
    );
    expect(incomplete.status).toBe('source_blocked');
    expect(incomplete.reasons.map((reason) => reason.code)).toEqual([
      'current_season_economics_incomplete',
    ]);
  });

  it('surfaces every unsupported management consequence without collapsing source economics', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({
        seasonEconomics: [
          row(2026, {
            proratedBonus: 250_000,
            optionBonus: 100_000,
            workoutBonus: 50_000,
            perGameRosterBonus: 75_000,
            otherBonus: 25_000,
          }),
          row(2027, {
            guaranteedSalary: 500_000,
            capNumber: 1_715_000,
            cashPaid: 1_715_000,
          }),
          row(2028, {
            baseSalary: 1_390_000,
            capNumber: 0,
            cashPaid: 0,
          }),
        ],
      }),
    );

    expect(result.status).toBe('capability_blocked');
    expect(result.reasons.map((reason) => reason.code)).toEqual([
      'future_guarantee_present',
      'legacy_proration_present',
      'option_bonus_present',
      'other_bonus_present',
      'per_game_roster_bonus_present',
      'void_year_economics_present',
      'workout_bonus_present',
    ]);
  });

  it('accepts sourced prepaid proration when every remaining active-contract season is present exactly once', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({
        activeContractStartSeason: 2025,
        activeContractEndSeason: 2027,
        seasonEconomics: [
          row(2026, { proratedBonus: 20_000 }),
          row(2027, {
            proratedBonus: 10_000,
            baseSalary: 1_300_000,
            capNumber: 1_310_000,
            cashPaid: 1_300_000,
          }),
        ],
      }),
    );

    expect(result.status).toBe('ready');
    expect(result.reasons).toEqual([]);
  });

  it('keeps legacy proration blocked when the remaining schedule is incomplete or contract bounds are unknown', () => {
    const incomplete = auditPreseasonContractAcquisition(
      candidate({
        activeContractStartSeason: 2025,
        activeContractEndSeason: 2027,
        seasonEconomics: [row(2026, { proratedBonus: 20_000 })],
      }),
    );
    const unbounded = auditPreseasonContractAcquisition(
      candidate({ seasonEconomics: [row(2026, { proratedBonus: 20_000 })] }),
    );

    expect(incomplete.status).toBe('capability_blocked');
    expect(incomplete.reasons.map((reason) => reason.code)).toContain(
      'legacy_proration_present',
    );
    expect(unbounded.status).toBe('capability_blocked');
    expect(unbounded.reasons.map((reason) => reason.code)).toContain(
      'legacy_proration_present',
    );
  });

  it('does not mistake current-season guaranteed salary or supported roster bonus for a missing capability', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({
        seasonEconomics: [
          row(2026, {
            guaranteedSalary: 800_000,
            rosterBonus: 250_000,
            capNumber: 1_465_000,
          }),
        ],
      }),
    );
    expect(result.status).toBe('ready');
    expect(result.reasons).toEqual([]);
  });

  it('builds a deterministic batch report with source and capability blockers kept separate', () => {
    const report = auditPreseasonContractAcquisitionBatch([
      candidate({
        referencePlayerId: 'player-c',
        postCutoffRosterTouched: true,
      }),
      candidate({
        referencePlayerId: 'player-b',
        seasonEconomics: [row(2026, { proratedBonus: 100_000 })],
      }),
      candidate({ referencePlayerId: 'player-a' }),
    ]);

    expect(report.summary).toEqual({
      total: 3,
      ready: 1,
      sourceBlocked: 1,
      capabilityBlocked: 1,
    });
    expect(report.results.map((result) => result.referencePlayerId)).toEqual([
      'player-a',
      'player-b',
      'player-c',
    ]);
    expect(report.blockingReasonCodes).toEqual([
      'legacy_proration_present',
      'post_cutoff_contract_state_requires_rewind',
    ]);
    expect(report.productionSeedBlocked).toBe(true);
  });

  it('fails closed when the source reports more than one active contract row', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({ activeContractTeams: ['Lions', 'Packers'] }),
    );
    expect(result.status).toBe('source_blocked');
    expect(result.reasons.map((reason) => reason.code)).toEqual([
      'ambiguous_active_contract_state',
    ]);
  });

  it('rejects duplicate player ids in a batch instead of double-counting coverage', () => {
    expect(() =>
      auditPreseasonContractAcquisitionBatch([
        candidate({ referencePlayerId: 'duplicate-player' }),
        candidate({ referencePlayerId: 'duplicate-player' }),
      ]),
    ).toThrow(/duplicate.*player/i);
  });

  it('treats source-null non-applicable bonus and guarantee fields as complete when cap/cash economics are present', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({
        seasonEconomics: [
          row(2026, {
            proratedBonus: null,
            optionBonus: null,
            rosterBonus: null,
            guaranteedSalary: null,
            workoutBonus: null,
            perGameRosterBonus: null,
            otherBonus: null,
          }),
        ],
      }),
    );
    expect(result.status).toBe('ready');
    expect(result.reasons).toEqual([]);
  });

  it('ignores pre-2026 and other-club historical economics when classifying the cutoff contract', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({
        seasonEconomics: [
          row(2024, {
            team: 'Lions',
            proratedBonus: 900_000,
            workoutBonus: 50_000,
          }),
          row(2026),
          row(2027, {
            team: 'Packers',
            optionBonus: 2_000_000,
            guaranteedSalary: 3_000_000,
          }),
        ],
      }),
    );
    expect(result.status).toBe('ready');
    expect(result.reasons).toEqual([]);
  });

  it('accepts an explicitly rewound post-cutoff contract state', () => {
    const result = auditPreseasonContractAcquisition(
      candidate({
        postCutoffRosterTouched: true,
        postCutoffContractStateRewound: true,
      }),
    );
    expect(result.status).toBe('ready');
    expect(result.reasons).toEqual([]);
  });
});
