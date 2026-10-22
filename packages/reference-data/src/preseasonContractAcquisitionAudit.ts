import type { HistoricalSeasonEconomics } from './historicalContractSource';

export type PreseasonContractAcquisitionCandidate = {
  readonly referencePlayerId: string;
  readonly referenceClubId: string;
  readonly sourceResolution: 'resolved' | 'missing';
  readonly postCutoffRosterTouched: boolean;
  readonly postCutoffContractStatePreserved?: boolean;
  readonly postCutoffContractStateRewound?: boolean;
  readonly activeContractTeams: readonly string[];
  readonly activeContractStartSeason?: number;
  readonly activeContractEndSeason?: number;
  readonly guaranteeAllocationStatus?: 'resolved' | 'unresolved';
  readonly seasonEconomics: readonly HistoricalSeasonEconomics[];
};

export type PreseasonContractAcquisitionStatus =
  'ready' | 'source_blocked' | 'capability_blocked';

export type PreseasonContractAcquisitionReasonCode =
  | 'historical_contract_source_missing'
  | 'post_cutoff_contract_state_requires_rewind'
  | 'ambiguous_active_contract_state'
  | 'active_contract_club_mismatch'
  | 'current_season_economics_missing'
  | 'ambiguous_current_season_economics'
  | 'current_season_economics_incomplete'
  | 'guarantee_allocation_unresolved'
  | 'future_guarantee_present'
  | 'legacy_proration_present'
  | 'option_bonus_present'
  | 'other_bonus_present'
  | 'per_game_roster_bonus_present'
  | 'void_year_economics_present'
  | 'workout_bonus_present';

export type PreseasonContractAcquisitionReason = {
  readonly code: PreseasonContractAcquisitionReasonCode;
};

export type PreseasonContractAcquisitionResult = {
  readonly referencePlayerId: string;
  readonly status: PreseasonContractAcquisitionStatus;
  readonly reasons: readonly PreseasonContractAcquisitionReason[];
};

export type PreseasonContractAcquisitionBatchReport = {
  readonly summary: {
    readonly total: number;
    readonly ready: number;
    readonly sourceBlocked: number;
    readonly capabilityBlocked: number;
  };
  readonly results: readonly PreseasonContractAcquisitionResult[];
  readonly blockingReasonCodes: readonly PreseasonContractAcquisitionReasonCode[];
  readonly productionSeedBlocked: boolean;
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const TEAM_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'nfl-ari': ['ARI', 'AZ', 'Cardinals'],
  'nfl-atl': ['ATL', 'Falcons'],
  'nfl-bal': ['BAL', 'Ravens'],
  'nfl-buf': ['BUF', 'Bills'],
  'nfl-car': ['CAR', 'Panthers'],
  'nfl-chi': ['CHI', 'Bears'],
  'nfl-cin': ['CIN', 'Bengals'],
  'nfl-cle': ['CLE', 'Browns'],
  'nfl-dal': ['DAL', 'Cowboys'],
  'nfl-den': ['DEN', 'Broncos'],
  'nfl-det': ['DET', 'Lions'],
  'nfl-gb': ['GB', 'Packers'],
  'nfl-hou': ['HOU', 'Texans'],
  'nfl-ind': ['IND', 'Colts'],
  'nfl-jax': ['JAX', 'Jaguars'],
  'nfl-kc': ['KC', 'Chiefs'],
  'nfl-lv': ['LV', 'Raiders'],
  'nfl-lac': ['LAC', 'Chargers'],
  'nfl-lar': ['LA', 'LAR', 'Rams'],
  'nfl-mia': ['MIA', 'Dolphins'],
  'nfl-min': ['MIN', 'Vikings'],
  'nfl-ne': ['NE', 'Patriots'],
  'nfl-no': ['NO', 'Saints'],
  'nfl-nyg': ['NYG', 'Giants'],
  'nfl-nyj': ['NYJ', 'Jets'],
  'nfl-phi': ['PHI', 'Eagles'],
  'nfl-pit': ['PIT', 'Steelers'],
  'nfl-sf': ['SF', '49ers'],
  'nfl-sea': ['SEA', 'Seahawks'],
  'nfl-tb': ['TB', 'Buccaneers'],
  'nfl-ten': ['TEN', 'Titans'],
  'nfl-was': ['WAS', 'Commanders'],
};

const teamMatchesClub = (team: string, clubId: string): boolean => {
  const parts = team.split('/').map((part) => part.trim());
  return (TEAM_ALIASES[clubId] ?? []).some((alias) => parts.includes(alias));
};

const reason = (
  code: PreseasonContractAcquisitionReasonCode,
): PreseasonContractAcquisitionReason => ({ code });

const nonZero = (value: number | null): boolean =>
  value !== null && value !== 0;

const currentEconomicsComplete = (row: HistoricalSeasonEconomics): boolean =>
  // OTC/nflverse carries non-applicable bonus/guarantee cells as NA/null while
  // still providing the authoritative base, cap and cash economics for the year.
  // Preserve those nulls as provenance; only absence of the material season totals
  // makes the source row incomplete.
  row.baseSalary !== null && row.capNumber !== null && row.cashPaid !== null;

const hasCompletePrepaidProrationSchedule = (
  candidate: PreseasonContractAcquisitionCandidate,
  relevantEconomics: readonly HistoricalSeasonEconomics[],
): boolean => {
  const start = candidate.activeContractStartSeason;
  const end = candidate.activeContractEndSeason;
  if (
    start === undefined ||
    end === undefined ||
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end)
  ) {
    return false;
  }
  const first = Math.max(2026, start);
  if (end < first) return false;

  const rowsBySeason = new Map<number, HistoricalSeasonEconomics[]>();
  for (const row of relevantEconomics) {
    const rows = rowsBySeason.get(row.season) ?? [];
    rows.push(row);
    rowsBySeason.set(row.season, rows);
  }
  for (let season = first; season <= end; season += 1) {
    const rows = rowsBySeason.get(season) ?? [];
    if (rows.length !== 1 || rows[0]!.proratedBonus === null) return false;
  }
  return !relevantEconomics.some(
    (row) =>
      nonZero(row.proratedBonus) && (row.season < first || row.season > end),
  );
};

export const auditPreseasonContractAcquisition = (
  candidate: PreseasonContractAcquisitionCandidate,
): PreseasonContractAcquisitionResult => {
  const sourceCodes: PreseasonContractAcquisitionReasonCode[] = [];

  if (candidate.sourceResolution === 'missing') {
    return {
      referencePlayerId: candidate.referencePlayerId,
      status: 'source_blocked',
      reasons: [reason('historical_contract_source_missing')],
    };
  }
  if (
    candidate.postCutoffRosterTouched &&
    candidate.postCutoffContractStatePreserved !== true &&
    candidate.postCutoffContractStateRewound !== true
  ) {
    sourceCodes.push('post_cutoff_contract_state_requires_rewind');
  }
  if (candidate.guaranteeAllocationStatus === 'unresolved') {
    sourceCodes.push('guarantee_allocation_unresolved');
  }
  if (candidate.activeContractTeams.length > 1) {
    sourceCodes.push('ambiguous_active_contract_state');
  } else if (
    candidate.activeContractTeams.length === 0 ||
    !candidate.activeContractTeams.some((team) =>
      teamMatchesClub(team, candidate.referenceClubId),
    )
  ) {
    sourceCodes.push('active_contract_club_mismatch');
  }

  const currentRows = candidate.seasonEconomics.filter(
    (row) =>
      row.season === 2026 &&
      teamMatchesClub(row.team, candidate.referenceClubId),
  );
  if (currentRows.length === 0) {
    sourceCodes.push('current_season_economics_missing');
  } else if (currentRows.length > 1) {
    sourceCodes.push('ambiguous_current_season_economics');
  } else if (!currentEconomicsComplete(currentRows[0]!)) {
    sourceCodes.push('current_season_economics_incomplete');
  }

  if (sourceCodes.length > 0) {
    return {
      referencePlayerId: candidate.referencePlayerId,
      status: 'source_blocked',
      reasons: [...new Set(sourceCodes)].sort(compareText).map(reason),
    };
  }

  const relevantEconomics = candidate.seasonEconomics.filter(
    (row) =>
      row.season >= 2026 &&
      teamMatchesClub(row.team, candidate.referenceClubId),
  );

  const capabilityCodes: PreseasonContractAcquisitionReasonCode[] = [];
  if (
    relevantEconomics.some(
      (row) => row.season > 2026 && nonZero(row.guaranteedSalary),
    )
  ) {
    capabilityCodes.push('future_guarantee_present');
  }
  if (
    relevantEconomics.some((row) => nonZero(row.proratedBonus)) &&
    !hasCompletePrepaidProrationSchedule(candidate, relevantEconomics)
  ) {
    capabilityCodes.push('legacy_proration_present');
  }
  if (relevantEconomics.some((row) => nonZero(row.optionBonus))) {
    capabilityCodes.push('option_bonus_present');
  }
  if (relevantEconomics.some((row) => nonZero(row.otherBonus))) {
    capabilityCodes.push('other_bonus_present');
  }
  if (relevantEconomics.some((row) => nonZero(row.perGameRosterBonus))) {
    capabilityCodes.push('per_game_roster_bonus_present');
  }
  if (
    relevantEconomics.some(
      (row) =>
        row.season > 2026 &&
        nonZero(row.baseSalary) &&
        row.capNumber === 0 &&
        row.cashPaid === 0,
    )
  ) {
    capabilityCodes.push('void_year_economics_present');
  }
  if (relevantEconomics.some((row) => nonZero(row.workoutBonus))) {
    capabilityCodes.push('workout_bonus_present');
  }

  if (capabilityCodes.length > 0) {
    return {
      referencePlayerId: candidate.referencePlayerId,
      status: 'capability_blocked',
      reasons: [...new Set(capabilityCodes)].sort(compareText).map(reason),
    };
  }

  return {
    referencePlayerId: candidate.referencePlayerId,
    status: 'ready',
    reasons: [],
  };
};

export const auditPreseasonContractAcquisitionBatch = (
  candidates: readonly PreseasonContractAcquisitionCandidate[],
): PreseasonContractAcquisitionBatchReport => {
  const playerIds = new Set<string>();
  for (const candidate of candidates) {
    if (playerIds.has(candidate.referencePlayerId)) {
      throw new TypeError(
        `duplicate contract-audit player id: ${candidate.referencePlayerId}`,
      );
    }
    playerIds.add(candidate.referencePlayerId);
  }

  const results = candidates
    .map(auditPreseasonContractAcquisition)
    .sort((a, b) => compareText(a.referencePlayerId, b.referencePlayerId));
  const blockingReasonCodes = [
    ...new Set(
      results
        .filter((result) => result.status !== 'ready')
        .flatMap((result) => result.reasons.map((entry) => entry.code)),
    ),
  ].sort(compareText);

  const summary = {
    total: results.length,
    ready: results.filter((result) => result.status === 'ready').length,
    sourceBlocked: results.filter(
      (result) => result.status === 'source_blocked',
    ).length,
    capabilityBlocked: results.filter(
      (result) => result.status === 'capability_blocked',
    ).length,
  };

  return {
    summary,
    results,
    blockingReasonCodes,
    productionSeedBlocked: summary.ready !== summary.total,
  };
};
