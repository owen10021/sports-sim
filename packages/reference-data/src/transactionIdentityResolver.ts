export type TransactionIdentityCandidate = {
  readonly referencePlayerId: string;
  readonly displayName: string;
  readonly position: string;
  /** Additional positions explicitly observed for this same stable identity. */
  readonly knownPositions?: readonly string[];
  /** Optional club evidence. This is a tie-breaker, never a substitute for name/position. */
  readonly clubId?: string;
};

export type TransactionIdentityAlias = {
  readonly rawName: string;
  readonly referencePlayerId: string;
  readonly sourceId: string;
};

export type TransactionIdentityParticipant = {
  readonly displayName: string;
  readonly position: string;
  readonly clubId?: string;
};

export type TransactionIdentityResolution =
  | {
      readonly status: 'resolved';
      readonly referencePlayerId: string;
      readonly resolution:
        'exact_name_position' | 'exact_name_position_club' | 'reviewed_alias';
      readonly aliasSourceId?: string;
    }
  | {
      readonly status: 'ambiguous';
      readonly candidateReferencePlayerIds: readonly string[];
      readonly reason: 'multiple_equally_supported_candidates';
    }
  | {
      readonly status: 'unresolved';
      readonly reason: 'no_exact_or_reviewed_alias_match';
    };

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

/**
 * Canonicalizes typography only. It deliberately does not correct spelling,
 * remove suffixes, or perform phonetic/edit-distance matching.
 */
export const canonicalTransactionIdentityName = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[’‘]/g, "'")
    .replace(/([A-Za-z])\.(?=[A-Za-z]\.|\s|$)/g, '$1')
    .replace(/[^A-Za-z0-9']+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const POSITION_COMPATIBILITY: Readonly<Record<string, readonly string[]>> = {
  QB: ['QB'],
  RB: ['RB', 'FB'],
  FB: ['FB', 'RB'],
  WR: ['WR'],
  TE: ['TE'],
  OT: ['OT', 'T', 'RT', 'LT'],
  RT: ['OT', 'T', 'RT'],
  LT: ['OT', 'T', 'LT'],
  T: ['OT', 'T', 'RT', 'LT'],
  G: ['G', 'OG', 'OL'],
  C: ['C', 'OL'],
  OL: ['OT', 'T', 'RT', 'LT', 'G', 'OG', 'C', 'OL'],
  DE: ['DE', 'EDGE', 'DL', 'OLB'],
  EDGE: ['EDGE', 'DE', 'OLB', 'LB', 'DL'],
  DT: ['DT', 'DL', 'NT'],
  DL: ['DE', 'DT', 'DL', 'NT'],
  LB: ['LB', 'ILB', 'OLB'],
  ILB: ['LB', 'ILB'],
  OLB: ['LB', 'OLB', 'DE', 'EDGE'],
  CB: ['CB', 'DB'],
  DB: ['CB', 'DB', 'S', 'SAF', 'FS', 'SS'],
  S: ['S', 'SAF', 'FS', 'SS', 'DB'],
  SAF: ['S', 'SAF', 'FS', 'SS', 'DB'],
  K: ['K'],
  P: ['P'],
  LS: ['LS'],
};

const compatiblePosition = (
  transactionPosition: string,
  candidatePosition: string,
): boolean => {
  const transaction = transactionPosition.trim().toUpperCase();
  const candidate = candidatePosition.trim().toUpperCase();
  return (POSITION_COMPATIBILITY[transaction] ?? [transaction]).includes(
    candidate,
  );
};

const normalizedKnownPositions = (
  candidate: TransactionIdentityCandidate,
): readonly string[] => {
  const positions = candidate.knownPositions ?? [];
  if (positions.some((position) => !position.trim())) {
    throw new TypeError(
      `candidate knownPositions must be non-empty for ${candidate.referencePlayerId}`,
    );
  }
  return [
    ...new Set(positions.map((position) => position.trim().toUpperCase())),
  ].sort(compareText);
};

const candidateHasCompatiblePosition = (
  transactionPosition: string,
  candidate: TransactionIdentityCandidate,
): boolean =>
  [candidate.position, ...normalizedKnownPositions(candidate)].some(
    (position) => compatiblePosition(transactionPosition, position),
  );

const uniqueCandidates = (
  candidates: readonly TransactionIdentityCandidate[],
): readonly TransactionIdentityCandidate[] => {
  const byId = new Map<string, TransactionIdentityCandidate>();
  for (const candidate of candidates) {
    if (!candidate.referencePlayerId.trim()) {
      throw new TypeError('candidate referencePlayerId must be non-empty');
    }
    const knownPositions = normalizedKnownPositions(candidate);
    const normalizedCandidate =
      knownPositions.length === 0
        ? candidate
        : { ...candidate, knownPositions };
    const existing = byId.get(candidate.referencePlayerId);
    if (
      existing !== undefined &&
      (existing.displayName !== normalizedCandidate.displayName ||
        existing.position !== normalizedCandidate.position ||
        existing.clubId !== normalizedCandidate.clubId ||
        JSON.stringify(normalizedKnownPositions(existing)) !==
          JSON.stringify(normalizedKnownPositions(normalizedCandidate)))
    ) {
      throw new TypeError(
        `conflicting candidate facts for ${candidate.referencePlayerId}`,
      );
    }
    byId.set(candidate.referencePlayerId, normalizedCandidate);
  }
  return [...byId.values()].sort((a, b) =>
    compareText(a.referencePlayerId, b.referencePlayerId),
  );
};

const ambiguous = (
  candidates: readonly TransactionIdentityCandidate[],
): TransactionIdentityResolution => ({
  status: 'ambiguous',
  candidateReferencePlayerIds: candidates
    .map((candidate) => candidate.referencePlayerId)
    .sort(compareText),
  reason: 'multiple_equally_supported_candidates',
});

const chooseExact = (
  participant: TransactionIdentityParticipant,
  candidates: readonly TransactionIdentityCandidate[],
): TransactionIdentityResolution | null => {
  const name = canonicalTransactionIdentityName(participant.displayName);
  const sameName = candidates.filter(
    (candidate) =>
      canonicalTransactionIdentityName(candidate.displayName) === name,
  );
  if (sameName.length === 0) return null;

  const positionMatches = sameName.filter((candidate) =>
    candidateHasCompatiblePosition(participant.position, candidate),
  );
  if (positionMatches.length === 0) return null;
  if (positionMatches.length === 1) {
    return {
      status: 'resolved',
      referencePlayerId: positionMatches[0]!.referencePlayerId,
      resolution: 'exact_name_position',
    };
  }

  if (participant.clubId !== undefined) {
    const clubMatches = positionMatches.filter(
      (candidate) => candidate.clubId === participant.clubId,
    );
    if (clubMatches.length === 1) {
      return {
        status: 'resolved',
        referencePlayerId: clubMatches[0]!.referencePlayerId,
        resolution: 'exact_name_position_club',
      };
    }
    if (clubMatches.length > 1) return ambiguous(clubMatches);
  }

  return ambiguous(positionMatches);
};

const validateAliases = (
  aliases: readonly TransactionIdentityAlias[],
  candidates: readonly TransactionIdentityCandidate[],
): readonly TransactionIdentityAlias[] => {
  const candidateIds = new Set(
    candidates.map((candidate) => candidate.referencePlayerId),
  );
  return [...aliases]
    .map((alias) => {
      if (!alias.rawName.trim()) {
        throw new TypeError('alias rawName must be non-empty');
      }
      if (!alias.sourceId.trim()) {
        throw new TypeError('alias sourceId must be non-empty');
      }
      if (!candidateIds.has(alias.referencePlayerId)) {
        throw new TypeError(
          `alias points at missing candidate ${alias.referencePlayerId}`,
        );
      }
      return alias;
    })
    .sort(
      (a, b) =>
        compareText(
          canonicalTransactionIdentityName(a.rawName),
          canonicalTransactionIdentityName(b.rawName),
        ) ||
        compareText(a.referencePlayerId, b.referencePlayerId) ||
        compareText(a.sourceId, b.sourceId),
    );
};

export const resolveTransactionParticipantIdentity = (
  participant: TransactionIdentityParticipant,
  candidateInput: readonly TransactionIdentityCandidate[],
  aliasInput: readonly TransactionIdentityAlias[],
): TransactionIdentityResolution => {
  const candidates = uniqueCandidates(candidateInput);
  const aliases = validateAliases(aliasInput, candidates);

  const exact = chooseExact(participant, candidates);
  if (exact !== null) return exact;

  const participantName = canonicalTransactionIdentityName(
    participant.displayName,
  );
  const matchingAliases = aliases.filter(
    (alias) =>
      canonicalTransactionIdentityName(alias.rawName) === participantName,
  );
  if (matchingAliases.length === 0) {
    return {
      status: 'unresolved',
      reason: 'no_exact_or_reviewed_alias_match',
    };
  }

  const candidateById = new Map(
    candidates.map((candidate) => [candidate.referencePlayerId, candidate]),
  );
  const compatibleAliasTargets = matchingAliases.filter((alias) => {
    const target = candidateById.get(alias.referencePlayerId)!;
    return candidateHasCompatiblePosition(participant.position, target);
  });
  const targetIds = [
    ...new Set(compatibleAliasTargets.map((alias) => alias.referencePlayerId)),
  ].sort(compareText);

  if (targetIds.length === 0) {
    return {
      status: 'unresolved',
      reason: 'no_exact_or_reviewed_alias_match',
    };
  }
  if (targetIds.length > 1) {
    return {
      status: 'ambiguous',
      candidateReferencePlayerIds: targetIds,
      reason: 'multiple_equally_supported_candidates',
    };
  }

  const targetId = targetIds[0]!;

  const sourceIds = compatibleAliasTargets
    .filter((alias) => alias.referencePlayerId === targetId)
    .map((alias) => alias.sourceId)
    .sort(compareText);
  return {
    status: 'resolved',
    referencePlayerId: targetId,
    resolution: 'reviewed_alias',
    aliasSourceId: sourceIds[0]!,
  };
};
