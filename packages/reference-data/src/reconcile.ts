export type ReferenceReconciliationFact = {
  readonly factId: string;
  readonly subjectId: string;
  readonly field: string;
  readonly value: unknown;
  readonly sourceId: string;
  readonly effectiveAt: string;
};

export type ReconciliationCandidate = {
  readonly value: unknown;
  readonly sourceIds: readonly string[];
};

export type ResolvedReferenceFact = {
  readonly subjectId: string;
  readonly field: string;
  readonly effectiveAt: string;
  readonly value: unknown;
  readonly sourceIds: readonly string[];
  readonly rationale:
    'single_source_fact' | 'sources_agree' | 'duplicate_source_fact_collapsed';
};

export type UnresolvedReferenceConflict = {
  readonly subjectId: string;
  readonly field: string;
  readonly effectiveAt: string;
  readonly candidates: readonly ReconciliationCandidate[];
  readonly sourceIds: readonly string[];
  readonly rationale: 'conflicting_values_require_explicit_resolution';
};

export type ReconciliationReport = {
  readonly resolved: readonly ResolvedReferenceFact[];
  readonly unresolved: readonly UnresolvedReferenceConflict[];
  readonly hasUnresolvedMaterialConflicts: boolean;
};

const compareText = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

const canonicalValue = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map(canonicalValue).join(',')}]`;
  }
  const row = value as Record<string, unknown>;
  return `{${Object.keys(row)
    .sort(compareText)
    .map((key) => `${JSON.stringify(key)}:${canonicalValue(row[key])}`)
    .join(',')}}`;
};

const uniqueSorted = (values: readonly string[]): readonly string[] =>
  [...new Set(values)].sort(compareText);

const groupKey = (fact: ReferenceReconciliationFact): string =>
  `${fact.subjectId}\u0000${fact.field}\u0000${fact.effectiveAt}`;

/**
 * Reconciles source facts without silently choosing a winner. Agreement is collapsed;
 * disagreement remains explicit and must be resolved by a separate, reviewable decision.
 */
export const reconcileReferenceFacts = (
  facts: readonly ReferenceReconciliationFact[],
): ReconciliationReport => {
  const groups = new Map<string, ReferenceReconciliationFact[]>();
  for (const fact of facts) {
    const key = groupKey(fact);
    const group = groups.get(key) ?? [];
    group.push(fact);
    groups.set(key, group);
  }

  const resolved: ResolvedReferenceFact[] = [];
  const unresolved: UnresolvedReferenceConflict[] = [];

  for (const key of [...groups.keys()].sort(compareText)) {
    const group = groups.get(key)!;
    const first = group[0]!;
    const candidates = new Map<
      string,
      { value: unknown; sourceIds: string[]; factIds: string[] }
    >();

    for (const fact of group) {
      const valueKey = canonicalValue(fact.value);
      const candidate = candidates.get(valueKey) ?? {
        value: fact.value,
        sourceIds: [],
        factIds: [],
      };
      candidate.sourceIds.push(fact.sourceId);
      candidate.factIds.push(fact.factId);
      candidates.set(valueKey, candidate);
    }

    const orderedCandidates = [...candidates.entries()]
      .sort(([a], [b]) => compareText(a, b))
      .map(([, candidate]) => ({
        value: candidate.value,
        sourceIds: uniqueSorted(candidate.sourceIds),
      }));

    if (orderedCandidates.length === 1) {
      const candidate = orderedCandidates[0]!;
      const distinctSources = candidate.sourceIds.length;
      const duplicateCollapsed = group.length > distinctSources;
      resolved.push({
        subjectId: first.subjectId,
        field: first.field,
        effectiveAt: first.effectiveAt,
        value: candidate.value,
        sourceIds: candidate.sourceIds,
        rationale: duplicateCollapsed
          ? 'duplicate_source_fact_collapsed'
          : distinctSources > 1
            ? 'sources_agree'
            : 'single_source_fact',
      });
      continue;
    }

    unresolved.push({
      subjectId: first.subjectId,
      field: first.field,
      effectiveAt: first.effectiveAt,
      candidates: orderedCandidates,
      sourceIds: uniqueSorted(group.map((fact) => fact.sourceId)),
      rationale: 'conflicting_values_require_explicit_resolution',
    });
  }

  return {
    resolved,
    unresolved,
    hasUnresolvedMaterialConflicts: unresolved.length > 0,
  };
};
