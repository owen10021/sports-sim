import { agreementCapCharge } from './contractMath';
import { activeAgreementFor, type SeasonAmount } from './contracts';
import {
  buildDevelopmentDecisionView,
  type DevelopmentDecisionView,
} from './developmentView';
import type { FootballPlayerStatistics } from './football';
import type { EntityId, RecordId } from './ids';
import type { ConfidenceBand } from './information';
import {
  buildOrganizationKnowledgeView,
  type BeliefView,
  type OrganizationKnowledgeView,
} from './knowledgeView';
import type { MedicalParticipation, ParticipationPreference } from './medical';
import {
  PackageFViewError,
  assertPackageFViewer,
  compareText,
  packageFAction,
  packageFReadMeta,
  publicEntityName,
  type PackageFAction,
  type PackageFReadMeta,
  type PackageFViewer,
} from './packageFCommon';
import { canonicalString } from './canonical';
import {
  activeRightsFor,
  currentRosterMembership,
  seasonOfDate,
  type RightsKind,
  type RosterStatus,
} from './roster';
import type { LeagueRulesetManifest } from './ruleset';
import type { FootballWorld } from './world';

/**
 * The canonical Package F player profile. One pattern serves every entry point (roster,
 * trade, free agency, draft, GameCast, history) so a player never looks different depending
 * on how the viewer arrived.
 *
 * Authoritative inputs: public league records (roster, rights, signed contracts, resolved
 * games, waivers), and the viewer organization's OWN knowledge (beliefs, claims, medical
 * reports/recommendations/clearances, plans, allocations, designations). Never read: player
 * capabilities, development profiles, role familiarity, medical episode/progress truth,
 * readiness, RNG or trace data. Knowledge filter: `buildOrganizationKnowledgeView` and the
 * development decision view. Everything is derived on demand and nothing is persisted.
 * Identity keys are record ids; names come from the public entity registry. There is no
 * universal rating or fixed potential, and conflicting staff views are never averaged.
 */

export type PackageFProfileEntry =
  'roster' | 'trade' | 'free_agency' | 'draft' | 'game' | 'history';

export interface PackageFProfileContext {
  readonly entry: PackageFProfileEntry;
}

export type PackageFRelationship = 'own' | 'other_club' | 'unattached';

/** What the viewer's club knows about availability; never engine truth. */
export type PackageFAvailability =
  | 'full'
  | 'limited'
  | 'out'
  | 'under_review'
  | 'no_known_concern'
  | 'not_known';

export type PackageFAttention =
  | 'unavailable'
  | 'limited_availability'
  | 'clearance_needed'
  | 'conflicting_staff_views'
  | 'contract_expiring'
  | 'on_waivers';

const ATTENTION_ORDER: readonly PackageFAttention[] = [
  'unavailable',
  'limited_availability',
  'clearance_needed',
  'conflicting_staff_views',
  'contract_expiring',
  'on_waivers',
];

export interface PackageFStaffViewSummary {
  /** Current (not superseded) staff views of this player. */
  readonly currentCount: number;
  readonly authorCount: number;
  /** Topics where different staff hold different current views. */
  readonly conflictingTopicCount: number;
}

export interface PackageFContractSummary {
  readonly agreementId: RecordId;
  readonly organizationId: EntityId;
  readonly organizationName: string;
  readonly signedAt: string;
  readonly startSeason: number;
  readonly finalSeason: number;
  readonly yearsRemaining: number;
  /** Null when the ruleset carries no transaction rules. */
  readonly capChargeBySeason: readonly SeasonAmount[] | null;
}

export type PackageFAssessmentContent =
  | {
      readonly kind: 'scouting';
      readonly questionKey: string;
      readonly reading: string | null;
      readonly dimensions: readonly {
        readonly dimension: string;
        readonly status: string;
        readonly confidence: string;
        readonly independentFamilies: number;
      }[];
      readonly strongDimensions: readonly string[];
      readonly weakDimensions: readonly string[];
      readonly unresolvedQuestionKeys: readonly string[];
    }
  | {
      readonly kind: 'medical';
      readonly episodeId: string;
      readonly structuralFinding: string;
      readonly riskFinding: string;
      readonly limitationFinding: string;
      readonly outlook: string;
      readonly uncertainty: string;
    }
  | { readonly kind: 'acquisition_tier'; readonly tier: string }
  | { readonly kind: 'other' };

export interface PackageFAssessmentRow {
  readonly beliefId: RecordId;
  readonly authorPersonId: EntityId;
  readonly authorName: string;
  readonly assessmentType: string;
  readonly topicKey: string;
  readonly formedAt: string;
  readonly confidence: ConfidenceBand;
  readonly status: 'current' | 'superseded';
  readonly supersedesBeliefId: RecordId | null;
  readonly supersededByBeliefId: RecordId | null;
  readonly evidenceClaimIds: readonly RecordId[];
  readonly evidenceSourceFamilyCount: number;
  readonly content: PackageFAssessmentContent;
}

export interface PackageFAssessmentDisagreement {
  readonly topicKey: string;
  readonly beliefIds: readonly RecordId[];
}

export interface PackageFAssessments {
  readonly rows: readonly PackageFAssessmentRow[];
  readonly disagreements: readonly PackageFAssessmentDisagreement[];
  readonly staffViews: PackageFStaffViewSummary;
}

export interface PackageFHealthReport {
  readonly reportId: RecordId;
  readonly evaluatorPersonId: EntityId;
  readonly evaluatorName: string;
  readonly formedAt: string;
  readonly confidence: ConfidenceBand;
  readonly status: 'current' | 'superseded';
  readonly structuralFinding: string;
  readonly riskFinding: string;
  readonly limitationFinding: string;
  readonly outlook: string;
  readonly uncertainty: string;
}

export interface PackageFHealthRecommendation {
  readonly recommendationId: RecordId;
  readonly medicalPersonId: EntityId;
  readonly medicalName: string;
  readonly participation: MedicalParticipation;
  readonly maxLoadUnits: number | null;
  readonly issuedAt: string;
}

export interface PackageFHealthClearance {
  readonly clearanceId: RecordId;
  readonly participation: MedicalParticipation;
  readonly maxLoadUnits: number | null;
  readonly committedAt: string;
}

export interface PackageFHealthEpisode {
  readonly episodeId: RecordId;
  /** From the club's own visible medical observations; null when none names it. */
  readonly conditionKey: string | null;
  readonly affectedActionKeys: readonly string[];
  readonly reports: readonly PackageFHealthReport[];
  readonly recommendations: readonly PackageFHealthRecommendation[];
  /** The club's decision, distinct from any recommendation or report. */
  readonly clearance: PackageFHealthClearance | null;
}

export interface PackageFHealthPreference {
  readonly preferenceId: RecordId;
  readonly episodeId: RecordId | null;
  readonly preference: ParticipationPreference;
  readonly recordedAt: string;
}

export interface PackageFRecentUsage {
  readonly gameId: RecordId;
  readonly playedAt: string;
  readonly plays: number;
  readonly workloadUnits: number;
}

export interface PackageFHealth {
  readonly episodes: readonly PackageFHealthEpisode[];
  readonly preferences: readonly PackageFHealthPreference[];
  /** What actually happened: public participation in resolved games, newest first. */
  readonly recentUsage: readonly PackageFRecentUsage[];
}

export interface PackageFSnapshot {
  readonly playerId: EntityId;
  readonly name: string;
  readonly primaryRole: string;
  readonly roleTags: readonly string[];
  readonly ageYears: number;
  readonly relationship: PackageFRelationship;
  readonly holderOrganizationId: EntityId | null;
  readonly holderName: string | null;
  readonly rosterStatus: RosterStatus | null;
  readonly availability: PackageFAvailability;
  readonly attention: readonly PackageFAttention[];
  readonly staffViews: PackageFStaffViewSummary;
}

export interface PackageFGameLine {
  readonly gameId: RecordId;
  readonly playedAt: string;
  readonly organizationId: EntityId;
  readonly opponentOrganizationId: EntityId;
  readonly opponentName: string;
  readonly plays: number;
  readonly workloadUnits: number;
  readonly statistics: FootballPlayerStatistics | null;
}

export interface PackageFFootballTotals {
  readonly plays: number;
  readonly workloadUnits: number;
  readonly passAttempts: number;
  readonly completions: number;
  readonly passingYards: number;
  readonly rushAttempts: number;
  readonly rushingYards: number;
  readonly targets: number;
  readonly receptions: number;
  readonly tackles: number;
}

export interface PackageFDesignation {
  readonly designationId: RecordId;
  readonly fixtureId: RecordId;
  readonly status: 'active' | 'inactive';
  readonly unitKey: string | null;
  readonly roleKey: string | null;
  readonly depthOrder: number | null;
  readonly committedAt: string;
}

export interface PackageFFootball {
  readonly gamesPlayed: number;
  readonly totals: PackageFFootballTotals;
  readonly recentGames: readonly PackageFGameLine[];
  /** The club's own game-day designations; empty for players it does not hold. */
  readonly designations: readonly PackageFDesignation[];
}

export interface PackageFObservation {
  readonly claimId: RecordId;
  readonly sourcePersonId: EntityId;
  readonly sourceName: string;
  readonly observedAt: string;
  readonly confidence: ConfidenceBand;
  readonly dimension: string;
  readonly signal: string;
  readonly possibleBias: string | null;
}

export interface PackageFDevelopment {
  readonly observations: readonly PackageFObservation[];
  readonly allocations: readonly {
    readonly allocationId: RecordId;
    readonly windowId: RecordId;
    readonly resourceKey: string;
    readonly scopeKey: string;
    readonly units: number;
    readonly teacherPersonId: EntityId | null;
    readonly teacherName: string | null;
    readonly responsibilityKeys: readonly string[];
    readonly committedAt: string;
  }[];
  readonly windows: readonly {
    readonly windowId: RecordId;
    readonly phaseKey: string;
    readonly fromDate: string;
    readonly toDate: string;
  }[];
  readonly schemeAssignments: readonly {
    readonly proposalId: RecordId;
    readonly schemeKey: string;
    readonly responsibilityKeys: readonly string[];
  }[];
  readonly planObjectives: readonly {
    readonly planId: RecordId;
    readonly scopeKey: string;
    readonly objectiveKey: string;
    readonly priority: string;
  }[];
}

export interface PackageFContractCareer {
  readonly contract: PackageFContractSummary | null;
  readonly rights: readonly {
    readonly rightId: RecordId;
    readonly kind: RightsKind;
    readonly holderOrganizationId: EntityId;
    readonly holderName: string;
    readonly effectiveFrom: string;
    readonly effectiveUntil: string | null;
  }[];
  readonly waiver: {
    readonly waiverId: RecordId;
    readonly waivingOrganizationId: EntityId;
    readonly waivingName: string;
    readonly openedAt: string;
    readonly claimDeadline: string;
  } | null;
}

export type PackageFHistoryEvent =
  | {
      readonly kind: 'game';
      readonly id: string;
      readonly date: string;
      readonly gameId: RecordId;
      readonly organizationId: EntityId;
      readonly plays: number;
      readonly workloadUnits: number;
    }
  | {
      readonly kind: 'roster';
      readonly id: string;
      readonly date: string;
      readonly membershipId: RecordId;
      readonly organizationId: EntityId;
      readonly organizationName: string;
      readonly status: RosterStatus;
      readonly until: string | null;
    }
  | {
      readonly kind: 'contract';
      readonly id: string;
      readonly date: string;
      readonly agreementId: RecordId;
      readonly organizationId: EntityId;
      readonly organizationName: string;
      readonly startSeason: number;
      readonly finalSeason: number;
      readonly contractStatus: string;
    }
  | {
      readonly kind: 'contract_end';
      readonly id: string;
      readonly date: string;
      readonly terminationId: RecordId;
      readonly agreementId: RecordId;
      readonly reason: string;
    }
  | {
      readonly kind: 'assessment';
      readonly id: string;
      readonly date: string;
      readonly beliefId: RecordId;
      readonly authorPersonId: EntityId;
      readonly authorName: string;
      readonly topicKey: string;
    }
  | {
      readonly kind: 'medical';
      readonly id: string;
      readonly date: string;
      readonly record: 'report' | 'recommendation' | 'clearance';
      readonly recordId: RecordId;
      readonly episodeId: RecordId;
    };

export interface PackageFPlayerProfile {
  readonly meta: PackageFReadMeta;
  readonly entry: PackageFProfileEntry;
  readonly snapshot: PackageFSnapshot;
  readonly football: PackageFFootball;
  readonly development: PackageFDevelopment;
  /** Own players only; `null` for any player the club does not hold. */
  readonly health: PackageFHealth | null;
  readonly contractCareer: PackageFContractCareer;
  readonly assessments: PackageFAssessments;
  readonly history: { readonly events: readonly PackageFHistoryEvent[] };
  readonly actions: readonly PackageFAction[];
}

/** Reusable per-request inputs so a roster does not rebuild the knowledge view per row. */
export interface PackageFPlayerContext {
  readonly world: FootballWorld;
  readonly viewer: PackageFViewer;
  readonly ruleset: LeagueRulesetManifest;
  readonly knowledge: OrganizationKnowledgeView;
  readonly development: DevelopmentDecisionView;
}

export const createPackageFPlayerContext = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
): PackageFPlayerContext => {
  assertPackageFViewer(world, viewer);
  const result = buildDevelopmentDecisionView(
    world,
    viewer.organizationId,
    viewer.actorPersonId,
  );
  if (!result.ok) throw new PackageFViewError(result.reason);
  return {
    world,
    viewer,
    ruleset,
    knowledge: buildOrganizationKnowledgeView(
      world,
      viewer.organizationId,
      viewer.actorPersonId,
    ),
    development: result.view,
  };
};

const asRecord = (value: unknown): Readonly<Record<string, unknown>> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const asString = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;
const asStringList = (value: unknown): readonly string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];

export const ageYearsOn = (birthDate: string, today: string): number => {
  const birth = birthDate.split('-').map(Number);
  const now = today.split('-').map(Number);
  const years = (now[0] ?? 0) - (birth[0] ?? 0);
  const beforeBirthday =
    (now[1] ?? 0) < (birth[1] ?? 0) ||
    ((now[1] ?? 0) === (birth[1] ?? 0) && (now[2] ?? 0) < (birth[2] ?? 0));
  return beforeBirthday ? years - 1 : years;
};

const mapMedicalContent = (
  assessment: unknown,
): PackageFAssessmentContent | null => {
  const a = asRecord(assessment);
  if (a === null) return null;
  const episodeId = asString(a.episodeId);
  const structural = asString(a.structuralFinding);
  const risk = asString(a.riskFinding);
  const limitation = asString(a.limitationFinding);
  const outlook = asString(a.outlook);
  const uncertainty = asString(a.uncertainty);
  if (
    episodeId === null ||
    structural === null ||
    risk === null ||
    limitation === null ||
    outlook === null ||
    uncertainty === null
  )
    return null;
  return {
    kind: 'medical',
    episodeId,
    structuralFinding: structural,
    riskFinding: risk,
    limitationFinding: limitation,
    outlook,
    uncertainty,
  };
};

const mapScoutingContent = (
  assessment: unknown,
): PackageFAssessmentContent | null => {
  const a = asRecord(assessment);
  if (a === null) return null;
  const questionKey = asString(a.questionKey);
  if (questionKey === null) return null;
  const dimensions = Array.isArray(a.dimensions)
    ? a.dimensions.flatMap((entry) => {
        const d = asRecord(entry);
        const dimension = d === null ? null : asString(d.dimension);
        const status = d === null ? null : asString(d.status);
        const confidence = d === null ? null : asString(d.confidence);
        if (d === null || dimension === null || status === null) return [];
        return [
          {
            dimension,
            status,
            confidence: confidence ?? 'unknown',
            independentFamilies:
              typeof d.independentFamilies === 'number'
                ? d.independentFamilies
                : 0,
          },
        ];
      })
    : [];
  return {
    kind: 'scouting',
    questionKey,
    reading: asString(a.reading),
    dimensions,
    strongDimensions: asStringList(a.strongDimensions),
    weakDimensions: asStringList(a.weakDimensions),
    unresolvedQuestionKeys: asStringList(a.unresolvedQuestionKeys),
  };
};

/** Whitelists the categorical content of a staff view; unknown shapes expose nothing. */
const contentOf = (belief: BeliefView): PackageFAssessmentContent => {
  if (belief.assessmentType === 'medical_status')
    return mapMedicalContent(belief.assessment) ?? { kind: 'other' };
  if (belief.assessmentType === 'scouting_assessment')
    return mapScoutingContent(belief.assessment) ?? { kind: 'other' };
  if (belief.assessmentType === 'acquisition_tier') {
    const tier = asString(asRecord(belief.assessment)?.tier);
    return tier === null
      ? { kind: 'other' }
      : { kind: 'acquisition_tier', tier };
  }
  return { kind: 'other' };
};

const topicKeyOf = (
  belief: BeliefView,
  content: PackageFAssessmentContent,
): string => {
  if (content.kind === 'scouting') return `scouting:${content.questionKey}`;
  if (content.kind === 'medical') return `medical:${content.episodeId}`;
  if (content.kind === 'acquisition_tier') return 'acquisition_tier';
  return `other:${belief.assessmentType}`;
};

const byRowOrder = (
  a: PackageFAssessmentRow,
  b: PackageFAssessmentRow,
): number =>
  compareText(a.topicKey, b.topicKey) ||
  compareText(a.formedAt, b.formedAt) ||
  compareText(a.beliefId, b.beliefId);

export const buildPackageFAssessments = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
): PackageFAssessments => {
  const beliefs = ctx.knowledge.beliefs.filter(
    (belief) =>
      belief.subject.kind === 'entity' && belief.subject.id === playerId,
  );
  const rows = beliefs
    .map((belief): PackageFAssessmentRow => {
      const content = contentOf(belief);
      return {
        beliefId: belief.id,
        authorPersonId: belief.authorPersonId,
        authorName: publicEntityName(ctx.world, belief.authorPersonId),
        assessmentType: belief.assessmentType,
        topicKey: topicKeyOf(belief, content),
        formedAt: belief.formedAt,
        confidence: belief.confidence,
        status: belief.supersededByBeliefId === null ? 'current' : 'superseded',
        supersedesBeliefId: belief.supersedesBeliefId,
        supersededByBeliefId: belief.supersededByBeliefId,
        evidenceClaimIds: [...belief.evidenceClaimIds].sort(compareText),
        evidenceSourceFamilyCount: belief.evidenceSourceFamilyIds.length,
        content,
      };
    })
    .sort(byRowOrder);

  const stanceOf = new Map<string, string>();
  for (const belief of beliefs)
    stanceOf.set(belief.id, canonicalString(belief.assessment));
  const topics = new Map<string, PackageFAssessmentRow[]>();
  for (const row of rows) {
    if (row.status !== 'current') continue;
    const list = topics.get(row.topicKey) ?? [];
    list.push(row);
    topics.set(row.topicKey, list);
  }
  const disagreements: PackageFAssessmentDisagreement[] = [];
  for (const [topicKey, list] of topics) {
    const authors = new Set(list.map((row) => row.authorPersonId));
    const stances = new Set(list.map((row) => stanceOf.get(row.beliefId)));
    if (authors.size >= 2 && stances.size >= 2)
      disagreements.push({
        topicKey,
        beliefIds: list.map((row) => row.beliefId).sort(compareText),
      });
  }
  disagreements.sort((a, b) => compareText(a.topicKey, b.topicKey));

  const current = rows.filter((row) => row.status === 'current');
  return {
    rows,
    disagreements,
    staffViews: {
      currentCount: current.length,
      authorCount: new Set(current.map((row) => row.authorPersonId)).size,
      conflictingTopicCount: disagreements.length,
    },
  };
};

const PARTICIPATION_SEVERITY: Readonly<Record<MedicalParticipation, number>> = {
  full: 1,
  limited: 3,
  out: 4,
};

export interface PackageFHealthInputs {
  readonly health: PackageFHealth;
  readonly availability: PackageFAvailability;
  readonly needsClearance: boolean;
}

const publicUsage = (
  world: FootballWorld,
  playerId: EntityId,
): readonly PackageFRecentUsage[] =>
  world.football.games
    .flatMap((game) => {
      const entry = game.participationSummary.find(
        (p) => p.playerId === playerId,
      );
      return entry === undefined
        ? []
        : [
            {
              gameId: game.id,
              playedAt: game.playedAt,
              plays: entry.plays,
              workloadUnits: entry.workloadUnits,
            },
          ];
    })
    .sort(
      (a, b) =>
        compareText(b.playedAt, a.playedAt) || compareText(a.gameId, b.gameId),
    )
    .slice(0, 5);

export const buildPackageFHealth = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
): PackageFHealthInputs => {
  const { world, development, knowledge } = ctx;
  const episodeOwner = new Map<string, EntityId>();
  for (const episode of world.medical.episodes)
    episodeOwner.set(episode.id, episode.playerId);
  const ownsEpisode = (episodeId: string): boolean =>
    episodeOwner.get(episodeId) === playerId;

  const reports = development.medical.reports.filter((r) =>
    ownsEpisode(r.episodeId),
  );
  const recommendations = development.medical.recommendations.filter(
    (r) => r.playerId === playerId,
  );
  const clearances = development.medical.clearances.filter(
    (c) => c.playerId === playerId,
  );
  const episodeIds = [
    ...new Set([
      ...reports.map((r) => r.episodeId as string),
      ...recommendations.map((r) => r.episodeId as string),
      ...clearances.map((c) => c.episodeId as string),
    ]),
  ].sort(compareText);

  const beliefById = new Map(knowledge.beliefs.map((b) => [b.id, b]));
  const episodes = episodeIds.map((episodeId): PackageFHealthEpisode => {
    const episodeReports = reports
      .filter((r) => r.episodeId === episodeId)
      .map((report): PackageFHealthReport | null => {
        const belief = beliefById.get(report.beliefId);
        if (belief === undefined) return null;
        const content = mapMedicalContent(belief.assessment);
        if (content === null || content.kind !== 'medical') return null;
        return {
          reportId: report.id,
          evaluatorPersonId: report.evaluatorPersonId,
          evaluatorName: publicEntityName(world, report.evaluatorPersonId),
          formedAt: report.formedAt,
          confidence: belief.confidence,
          status:
            belief.supersededByBeliefId === null ? 'current' : 'superseded',
          structuralFinding: content.structuralFinding,
          riskFinding: content.riskFinding,
          limitationFinding: content.limitationFinding,
          outlook: content.outlook,
          uncertainty: content.uncertainty,
        };
      })
      .filter((r): r is PackageFHealthReport => r !== null)
      .sort(
        (a, b) =>
          compareText(a.formedAt, b.formedAt) ||
          compareText(a.reportId, b.reportId),
      );
    const episodeRecommendations = recommendations
      .filter((r) => r.episodeId === episodeId)
      .map((r): PackageFHealthRecommendation => ({
        recommendationId: r.recommendationId,
        medicalPersonId: r.medicalPersonId,
        medicalName: publicEntityName(world, r.medicalPersonId),
        participation: r.participation,
        maxLoadUnits: r.maxLoadUnits,
        issuedAt: r.issuedAt,
      }))
      .sort(
        (a, b) =>
          compareText(a.issuedAt, b.issuedAt) ||
          compareText(a.recommendationId, b.recommendationId),
      );
    const episodeClearances = clearances.filter(
      (c) => c.episodeId === episodeId,
    );
    const heads = episodeClearances
      .filter(
        (c) => !episodeClearances.some((o) => o.supersedesClearanceId === c.id),
      )
      .sort(
        (a, b) =>
          compareText(b.committedAt, a.committedAt) || compareText(b.id, a.id),
      );
    const head = heads[0];
    const observation = knowledge.claims.find((claim) => {
      if (claim.propositionType !== 'medical_recheck_observation') return false;
      return asString(asRecord(claim.proposition)?.episodeId) === episodeId;
    });
    const observed = asRecord(observation?.proposition);
    return {
      episodeId: episodeId as RecordId,
      conditionKey: asString(observed?.conditionKey),
      affectedActionKeys: [...asStringList(observed?.affectedActionKeys)].sort(
        compareText,
      ),
      reports: episodeReports,
      recommendations: episodeRecommendations,
      clearance:
        head === undefined
          ? null
          : {
              clearanceId: head.id,
              participation: head.participation,
              maxLoadUnits: head.maxLoadUnits,
              committedAt: head.committedAt,
            },
    };
  });

  const visibleClaimIds = new Set(knowledge.claims.map((c) => c.id));
  const knownEpisodes = new Set(episodeIds);
  const preferences = world.medical.preferences
    .filter(
      (p) =>
        p.playerId === playerId &&
        p.sourceClaimIds.every((id) => visibleClaimIds.has(id)) &&
        (p.episodeId === null || knownEpisodes.has(p.episodeId)),
    )
    .map((p): PackageFHealthPreference => ({
      preferenceId: p.id,
      episodeId: p.episodeId,
      preference: p.preference,
      recordedAt: p.recordedAt,
    }))
    .sort(
      (a, b) =>
        compareText(a.recordedAt, b.recordedAt) ||
        compareText(a.preferenceId, b.preferenceId),
    );

  let availability: PackageFAvailability = 'no_known_concern';
  let worst = 0;
  let needsClearance = false;
  for (const episode of episodes) {
    const severity =
      episode.clearance === null
        ? 2
        : PARTICIPATION_SEVERITY[episode.clearance.participation];
    if (episode.clearance === null) needsClearance = true;
    if (severity > worst) {
      worst = severity;
      availability =
        episode.clearance === null
          ? 'under_review'
          : episode.clearance.participation;
    }
  }
  return {
    health: {
      episodes,
      preferences,
      recentUsage: publicUsage(world, playerId),
    },
    availability,
    needsClearance,
  };
};

export const buildPackageFContractSummary = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
): PackageFContractSummary | null => {
  const { world, ruleset } = ctx;
  const agreement = activeAgreementFor(world.contracts, playerId);
  if (agreement === undefined) return null;
  const season = seasonOfDate(world.simDate);
  const years = agreement.terms.years;
  const finalSeason = years[years.length - 1]!.season;
  const rules = ruleset.rules.transactions;
  return {
    agreementId: agreement.id,
    organizationId: agreement.organizationId,
    organizationName: publicEntityName(world, agreement.organizationId),
    signedAt: agreement.signedAt,
    startSeason: agreement.terms.startSeason,
    finalSeason,
    yearsRemaining: Math.max(0, finalSeason - season + 1),
    capChargeBySeason:
      rules === undefined
        ? null
        : years
            .filter((y) => y.season >= season)
            .map((y) => ({
              season: y.season,
              amount: agreementCapCharge(rules.contracts, agreement, y.season),
            })),
  };
};

const sumTotals = (
  lines: readonly PackageFGameLine[],
): PackageFFootballTotals => {
  const stat = (pick: (s: FootballPlayerStatistics) => number): number =>
    lines.reduce(
      (sum, l) => sum + (l.statistics === null ? 0 : pick(l.statistics)),
      0,
    );
  return {
    plays: lines.reduce((sum, l) => sum + l.plays, 0),
    workloadUnits: lines.reduce((sum, l) => sum + l.workloadUnits, 0),
    passAttempts: stat((s) => s.passAttempts),
    completions: stat((s) => s.completions),
    passingYards: stat((s) => s.passingYards),
    rushAttempts: stat((s) => s.rushAttempts),
    rushingYards: stat((s) => s.rushingYards),
    targets: stat((s) => s.targets),
    receptions: stat((s) => s.receptions),
    tackles: stat((s) => s.tackles),
  };
};

const gameLines = (
  world: FootballWorld,
  playerId: EntityId,
): readonly PackageFGameLine[] =>
  world.football.games
    .flatMap((game) => {
      const entry = game.participationSummary.find(
        (p) => p.playerId === playerId,
      );
      if (entry === undefined) return [];
      const opponent =
        entry.organizationId === game.homeOrganizationId
          ? game.awayOrganizationId
          : game.homeOrganizationId;
      return [
        {
          gameId: game.id,
          playedAt: game.playedAt,
          organizationId: entry.organizationId,
          opponentOrganizationId: opponent,
          opponentName: publicEntityName(world, opponent),
          plays: entry.plays,
          workloadUnits: entry.workloadUnits,
          statistics:
            game.statistics.players.find((p) => p.playerId === playerId) ??
            null,
        },
      ];
    })
    .sort(
      (a, b) =>
        compareText(b.playedAt, a.playedAt) || compareText(a.gameId, b.gameId),
    );

const buildFootball = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
  own: boolean,
): PackageFFootball => {
  const lines = gameLines(ctx.world, playerId);
  return {
    gamesPlayed: lines.length,
    totals: sumTotals(lines),
    recentGames: lines.slice(0, 5),
    designations: own
      ? ctx.world.football.designations
          .filter(
            (d) =>
              d.playerId === playerId &&
              d.organizationId === ctx.viewer.organizationId,
          )
          .map((d): PackageFDesignation => ({
            designationId: d.id,
            fixtureId: d.fixtureId,
            status: d.status,
            unitKey: d.unitKey,
            roleKey: d.roleKey,
            depthOrder: d.depthOrder,
            committedAt: d.committedAt,
          }))
          .sort(
            (a, b) =>
              compareText(b.committedAt, a.committedAt) ||
              compareText(a.designationId, b.designationId),
          )
      : [],
  };
};

const buildDevelopment = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
  own: boolean,
): PackageFDevelopment => {
  const { world, knowledge, development } = ctx;
  const observations = knowledge.claims
    .flatMap((claim): PackageFObservation[] => {
      if (
        claim.subject.kind !== 'entity' ||
        claim.subject.id !== playerId ||
        claim.propositionType !== 'prospect_observation'
      )
        return [];
      const p = asRecord(claim.proposition);
      const dimension = asString(p?.dimension);
      const signal = asString(p?.signal);
      if (dimension === null || signal === null) return [];
      return [
        {
          claimId: claim.id,
          sourcePersonId: claim.sourcePersonId,
          sourceName: publicEntityName(world, claim.sourcePersonId),
          observedAt: claim.observedAt,
          confidence: claim.confidence,
          dimension,
          signal,
          possibleBias: claim.possibleBias,
        },
      ];
    })
    .sort(
      (a, b) =>
        compareText(a.observedAt, b.observedAt) ||
        compareText(a.claimId, b.claimId),
    );
  if (!own)
    return {
      observations,
      allocations: [],
      windows: [],
      schemeAssignments: [],
      planObjectives: [],
    };

  const allocations = development.opportunity.allocations
    .filter((a) => a.playerId === playerId)
    .map((a) => ({
      allocationId: a.allocationId,
      windowId: a.windowId,
      resourceKey: a.resourceKey,
      scopeKey: a.scopeKey,
      units: a.units,
      teacherPersonId: a.teacherPersonId,
      teacherName:
        a.teacherPersonId === null
          ? null
          : publicEntityName(world, a.teacherPersonId),
      responsibilityKeys: a.responsibilityKeys,
      committedAt: a.committedAt,
    }));
  const windowIds = new Set(allocations.map((a) => a.windowId));
  return {
    observations,
    allocations,
    windows: development.opportunity.windows
      .filter((w) => windowIds.has(w.windowId))
      .map((w) => ({
        windowId: w.windowId,
        phaseKey: w.phaseKey,
        fromDate: w.fromDate,
        toDate: w.toDate,
      })),
    schemeAssignments: development.schemeAssignments
      .filter((s) => s.playerId === playerId)
      .map((s) => ({
        proposalId: s.proposalId,
        schemeKey: s.schemeKey,
        responsibilityKeys: s.responsibilityKeys,
      })),
    planObjectives: development.plans.flatMap((plan) =>
      plan.objectives
        .filter(
          (objective) =>
            asString(asRecord(objective.target)?.playerId) === playerId,
        )
        .map((objective) => ({
          planId: plan.planId,
          scopeKey: plan.scopeKey,
          objectiveKey: objective.key,
          priority: objective.priority as string,
        })),
    ),
  };
};

const buildContractCareer = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
): PackageFContractCareer => {
  const { world } = ctx;
  const waiver = world.roster.waivers.find(
    (w) => w.playerId === playerId && w.status === 'open',
  );
  return {
    contract: buildPackageFContractSummary(ctx, playerId),
    rights: activeRightsFor(world.roster, playerId, world.simDate).map((r) => ({
      rightId: r.id,
      kind: r.kind,
      holderOrganizationId: r.holderOrganizationId,
      holderName: publicEntityName(world, r.holderOrganizationId),
      effectiveFrom: r.effectiveFrom,
      effectiveUntil: r.effectiveUntil,
    })),
    waiver:
      waiver === undefined
        ? null
        : {
            waiverId: waiver.id,
            waivingOrganizationId: waiver.waivingOrganizationId,
            waivingName: publicEntityName(world, waiver.waivingOrganizationId),
            openedAt: waiver.openedAt,
            claimDeadline: waiver.claimDeadline,
          },
  };
};

const byEventOrder = (
  a: PackageFHistoryEvent,
  b: PackageFHistoryEvent,
): number => compareText(b.date, a.date) || compareText(a.id, b.id);

const buildHistory = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
  health: PackageFHealth | null,
  assessments: PackageFAssessments,
): readonly PackageFHistoryEvent[] => {
  const { world } = ctx;
  const events: PackageFHistoryEvent[] = [];
  for (const line of gameLines(world, playerId))
    events.push({
      kind: 'game',
      id: `game:${line.gameId}`,
      date: line.playedAt,
      gameId: line.gameId,
      organizationId: line.organizationId,
      plays: line.plays,
      workloadUnits: line.workloadUnits,
    });
  for (const m of world.roster.memberships.filter(
    (x) => x.playerId === playerId,
  ))
    events.push({
      kind: 'roster',
      id: `roster:${m.id}`,
      date: m.effectiveFrom,
      membershipId: m.id,
      organizationId: m.organizationId,
      organizationName: publicEntityName(world, m.organizationId),
      status: m.status,
      until: m.effectiveUntil,
    });
  for (const a of world.contracts.agreements.filter(
    (x) => x.playerId === playerId,
  ))
    events.push({
      kind: 'contract',
      id: `contract:${a.id}`,
      date: a.signedAt,
      agreementId: a.id,
      organizationId: a.organizationId,
      organizationName: publicEntityName(world, a.organizationId),
      startSeason: a.terms.startSeason,
      finalSeason: a.terms.years[a.terms.years.length - 1]!.season,
      contractStatus: a.status,
    });
  for (const t of world.contracts.terminations.filter(
    (x) => x.playerId === playerId,
  ))
    events.push({
      kind: 'contract_end',
      id: `contract_end:${t.id}`,
      date: t.terminatedAt,
      terminationId: t.id,
      agreementId: t.agreementId,
      reason: t.reason,
    });
  for (const row of assessments.rows)
    events.push({
      kind: 'assessment',
      id: `assessment:${row.beliefId}`,
      date: row.formedAt,
      beliefId: row.beliefId,
      authorPersonId: row.authorPersonId,
      authorName: row.authorName,
      topicKey: row.topicKey,
    });
  if (health !== null)
    for (const episode of health.episodes) {
      for (const r of episode.reports)
        events.push({
          kind: 'medical',
          id: `medical:report:${r.reportId}`,
          date: r.formedAt,
          record: 'report',
          recordId: r.reportId,
          episodeId: episode.episodeId,
        });
      for (const r of episode.recommendations)
        events.push({
          kind: 'medical',
          id: `medical:recommendation:${r.recommendationId}`,
          date: r.issuedAt,
          record: 'recommendation',
          recordId: r.recommendationId,
          episodeId: episode.episodeId,
        });
      if (episode.clearance !== null)
        events.push({
          kind: 'medical',
          id: `medical:clearance:${episode.clearance.clearanceId}`,
          date: episode.clearance.committedAt,
          record: 'clearance',
          recordId: episode.clearance.clearanceId,
          episodeId: episode.episodeId,
        });
    }
  return events.sort(byEventOrder);
};

export const packageFPlayerActions = (
  world: FootballWorld,
  viewer: PackageFViewer,
  relationship: PackageFRelationship,
): readonly PackageFAction[] =>
  relationship === 'own'
    ? [
        packageFAction(
          world,
          viewer,
          'propose_roster_change',
          'roster',
          'propose',
        ),
        packageFAction(
          world,
          viewer,
          'execute_roster_change',
          'roster',
          'execute',
        ),
        packageFAction(
          world,
          viewer,
          'record_medical_recommendation',
          'medical_clearance',
          'advise',
        ),
        packageFAction(
          world,
          viewer,
          'propose_medical_clearance',
          'medical_clearance',
          'propose',
        ),
        packageFAction(
          world,
          viewer,
          'propose_workload',
          'workload_usage',
          'propose',
        ),
      ]
    : [
        packageFAction(
          world,
          viewer,
          'advise_acquisition',
          'acquisition',
          'advise',
        ),
        packageFAction(
          world,
          viewer,
          'propose_acquisition',
          'acquisition',
          'propose',
        ),
      ];

export const attentionFor = (
  availability: PackageFAvailability,
  needsClearance: boolean,
  staffViews: PackageFStaffViewSummary,
  contract: PackageFContractSummary | null,
  onWaivers: boolean,
  own: boolean,
): readonly PackageFAttention[] => {
  const found = new Set<PackageFAttention>();
  if (availability === 'out') found.add('unavailable');
  if (availability === 'limited') found.add('limited_availability');
  if (needsClearance) found.add('clearance_needed');
  if (staffViews.conflictingTopicCount > 0)
    found.add('conflicting_staff_views');
  if (own && contract !== null && contract.yearsRemaining <= 1)
    found.add('contract_expiring');
  if (onWaivers) found.add('on_waivers');
  return ATTENTION_ORDER.filter((item) => found.has(item));
};

export interface PackageFPlayerIdentity {
  readonly relationship: PackageFRelationship;
  readonly holderOrganizationId: EntityId | null;
  readonly rosterStatus: RosterStatus | null;
}

export const playerIdentityFor = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
): PackageFPlayerIdentity => {
  const { world, viewer } = ctx;
  const rights = activeRightsFor(world.roster, playerId, world.simDate);
  const holder =
    rights.find((r) => r.kind === 'contract')?.holderOrganizationId ??
    rights[0]?.holderOrganizationId ??
    null;
  const membership = currentRosterMembership(
    world.roster,
    playerId,
    world.simDate,
  );
  const relationship: PackageFRelationship =
    holder === null
      ? 'unattached'
      : holder === viewer.organizationId
        ? 'own'
        : 'other_club';
  return {
    relationship,
    holderOrganizationId: holder,
    rosterStatus: membership?.status ?? null,
  };
};

export const buildPackageFPlayerProfileFrom = (
  ctx: PackageFPlayerContext,
  playerId: EntityId,
  context: PackageFProfileContext,
): PackageFPlayerProfile => {
  const { world, viewer } = ctx;
  const player = world.roster.players.find((p) => p.personId === playerId);
  if (player === undefined)
    throw new PackageFViewError('player is not in the league record');
  const identity = playerIdentityFor(ctx, playerId);
  const own = identity.relationship === 'own';
  const assessments = buildPackageFAssessments(ctx, playerId);
  const medical = own ? buildPackageFHealth(ctx, playerId) : null;
  const contractCareer = buildContractCareer(ctx, playerId);
  const availability: PackageFAvailability =
    medical === null ? 'not_known' : medical.availability;
  const attention = attentionFor(
    availability,
    medical?.needsClearance ?? false,
    assessments.staffViews,
    contractCareer.contract,
    contractCareer.waiver !== null,
    own,
  );
  const health = medical === null ? null : medical.health;
  return {
    meta: packageFReadMeta(world, viewer),
    entry: context.entry,
    snapshot: {
      playerId,
      name: publicEntityName(world, playerId),
      primaryRole: player.primaryRole,
      roleTags: [...player.roleTags].sort(compareText),
      ageYears: ageYearsOn(player.birthDate, world.simDate),
      relationship: identity.relationship,
      holderOrganizationId: identity.holderOrganizationId,
      holderName:
        identity.holderOrganizationId === null
          ? null
          : publicEntityName(world, identity.holderOrganizationId),
      rosterStatus: identity.rosterStatus,
      availability,
      attention,
      staffViews: assessments.staffViews,
    },
    football: buildFootball(ctx, playerId, own),
    development: buildDevelopment(ctx, playerId, own),
    health,
    contractCareer,
    assessments,
    history: { events: buildHistory(ctx, playerId, health, assessments) },
    actions: packageFPlayerActions(world, viewer, identity.relationship),
  };
};

export const buildPackageFPlayerProfile = (
  world: FootballWorld,
  viewer: PackageFViewer,
  playerId: EntityId,
  context: PackageFProfileContext,
  ruleset: LeagueRulesetManifest,
): PackageFPlayerProfile =>
  buildPackageFPlayerProfileFrom(
    createPackageFPlayerContext(world, viewer, ruleset),
    playerId,
    context,
  );

export type PackageFComparisonValue = string | number | boolean | null;

export interface PackageFComparisonRow {
  readonly key: string;
  readonly left: PackageFComparisonValue;
  readonly right: PackageFComparisonValue;
}

export interface PackageFPlayerComparison {
  readonly meta: PackageFReadMeta;
  readonly left: PackageFPlayerProfile;
  readonly right: PackageFPlayerProfile;
  /** Identical semantic rows for both candidates; there is no blended or winning score. */
  readonly rows: readonly PackageFComparisonRow[];
}

const comparisonRows = (
  left: PackageFPlayerProfile,
  right: PackageFPlayerProfile,
): readonly PackageFComparisonRow[] => {
  const row = (
    key: string,
    pick: (p: PackageFPlayerProfile) => PackageFComparisonValue,
  ): PackageFComparisonRow => ({ key, left: pick(left), right: pick(right) });
  const nextCap = (p: PackageFPlayerProfile): number | null =>
    p.contractCareer.contract?.capChargeBySeason?.[0]?.amount ?? null;
  return [
    row('position', (p) => p.snapshot.primaryRole),
    row('age', (p) => p.snapshot.ageYears),
    row('relationship', (p) => p.snapshot.relationship),
    row('roster_status', (p) => p.snapshot.rosterStatus),
    row('availability', (p) => p.snapshot.availability),
    row(
      'contract_final_season',
      (p) => p.contractCareer.contract?.finalSeason ?? null,
    ),
    row(
      'contract_years_remaining',
      (p) => p.contractCareer.contract?.yearsRemaining ?? null,
    ),
    row('next_cap_charge', (p) => nextCap(p)),
    row('staff_views', (p) => p.snapshot.staffViews.currentCount),
    row(
      'conflicting_staff_topics',
      (p) => p.snapshot.staffViews.conflictingTopicCount,
    ),
    row('games_played', (p) => p.football.gamesPlayed),
  ];
};

export const comparePackageFPlayers = (
  world: FootballWorld,
  viewer: PackageFViewer,
  ruleset: LeagueRulesetManifest,
  leftPlayerId: EntityId,
  rightPlayerId: EntityId,
): PackageFPlayerComparison => {
  const ctx = createPackageFPlayerContext(world, viewer, ruleset);
  const context: PackageFProfileContext = { entry: 'roster' };
  const left = buildPackageFPlayerProfileFrom(ctx, leftPlayerId, context);
  const right = buildPackageFPlayerProfileFrom(ctx, rightPlayerId, context);
  return {
    meta: packageFReadMeta(world, viewer),
    left,
    right,
    rows: comparisonRows(left, right),
  };
};
