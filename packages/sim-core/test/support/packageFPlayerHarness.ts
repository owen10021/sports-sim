import type { FootballWorld, PackageFViewer } from '../../src/index';
import { D_TODAY, NF, dRunner } from './packageDHarness';
import { okResult, type Runner } from './orgHarness';

export const GM_VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};

export const OWN_PLAYER = 'player-nf-01';
export const OTHER_OWN_PLAYER = 'player-nf-02';
export const RIVAL_PLAYER = 'player-sp-02';

export const createEpisode = (
  r: Runner,
  playerId: string,
  conditionKey = 'synthetic_knee',
): string => {
  okResult(
    r.run({
      type: 'CreateMedicalEpisode',
      playerId,
      conditionKey,
      onsetAt: D_TODAY,
      sourceKind: 'synthetic_test',
      affectedActionKeys: ['burst'],
      initialStructuralSeverityBp: 6500,
      recoveryResponsivenessBp: 8500,
      baselineReinjuryRiskBp: 8000,
    }),
  );
  return r.kernel.world.medical.episodes.at(-1)!.id;
};

export const grantMedicalAdvice = (r: Runner): void => {
  okResult(
    r.run({
      type: 'GrantAuthority',
      organizationId: NF.org,
      actingPersonId: NF.owner,
      personId: NF.scout,
      category: 'medical_clearance',
      rights: ['advise', 'communicate'],
      transferable: false,
    }),
  );
};

export const submitClearance = (
  r: Runner,
  episodeId: string,
  playerId: string,
  participation: 'out' | 'limited' | 'full',
  maxLoadUnits: number | null,
): string => {
  okResult(
    r.run({
      type: 'SubmitProposal',
      organizationId: NF.org,
      actingPersonId: NF.owner,
      category: 'medical_clearance',
      subjects: [{ kind: 'entity', id: playerId }],
      termsType: 'medical_clearance_v1',
      terms: { episodeId, playerId, participation, maxLoadUnits },
      requiredApproverPersonIds: [],
      expiresAt: null,
      contingencies: {},
    }),
  );
  return r.kernel.world.decisions.proposals.at(-1)!.id;
};

export const commitClearance = (r: Runner, proposalId: string): void => {
  okResult(
    r.run({
      type: 'CommitMedicalClearanceProposal',
      proposalId,
      actingPersonId: NF.owner,
      expectedRevision: 1,
      beliefIds: [],
      evidenceClaimIds: [],
      rationale: { note: 'clearance decision' },
    }),
  );
};

export interface MedicalFixture {
  readonly runner: Runner;
  readonly world: FootballWorld;
  readonly reportedEpisodeId: string;
  readonly hiddenEpisodeId: string;
}

/**
 * Package D world where the club has reassessed (and so knows about) one episode for
 * OWN_PLAYER, recommended `limited`, and cleared `out`, while a second episode for
 * OTHER_OWN_PLAYER exists in the engine but has never been reported to the club.
 */
export const medicalFixture = (): MedicalFixture => {
  const r = dRunner();
  const reportedEpisodeId = createEpisode(r, OWN_PLAYER);
  const hiddenEpisodeId = createEpisode(r, OTHER_OWN_PLAYER, 'synthetic_ankle');
  okResult(r.run({ type: 'AdvanceDays', days: 7 }));
  okResult(
    r.run({
      type: 'ReassessMedicalEpisode',
      episodeId: reportedEpisodeId,
      organizationId: NF.org,
      evaluatorPersonId: NF.owner,
    }),
  );
  grantMedicalAdvice(r);
  const report = r.kernel.world.medical.reports.at(-1)!;
  okResult(
    r.run({
      type: 'RecordMedicalRecommendation',
      organizationId: NF.org,
      actingPersonId: NF.scout,
      episodeId: reportedEpisodeId,
      participation: 'limited',
      maxLoadUnits: 40,
      basisClaimIds: [...report.evidenceClaimIds],
      basisBeliefIds: [report.beliefId],
    }),
  );
  commitClearance(
    r,
    submitClearance(r, reportedEpisodeId, OWN_PLAYER, 'out', 0),
  );
  return {
    runner: r,
    world: r.kernel.world,
    reportedEpisodeId,
    hiddenEpisodeId,
  };
};

/** A club-visible observation claim about a player, from one source family. */
export const recordPlayerObservation = (
  r: Runner,
  by: string,
  playerId: string,
  family: string,
): string => {
  okResult(
    r.run({
      type: 'RecordClaim',
      organizationId: NF.org,
      actingPersonId: by,
      subject: { kind: 'entity', id: playerId },
      propositionType: 'prospect_observation',
      proposition: { dimension: 'burst', signal: 'positive' },
      sourceFamilyId: family,
      observedAt: r.kernel.world.simDate,
      visibility: 'organization',
      confidence: 'medium',
      possibleBias: null,
      corroboratesClaimIds: [],
      contradictsClaimIds: [],
    }),
  );
  return r.kernel.world.information.claims.at(-1)!.id;
};

export const formTierBelief = (
  r: Runner,
  by: string,
  playerId: string,
  tier: string,
  evidenceClaimId: string,
  supersedesBeliefId: string | null = null,
) => {
  okResult(
    r.run({
      type: 'FormBelief',
      organizationId: NF.org,
      actingPersonId: by,
      subject: { kind: 'entity', id: playerId },
      assessmentType: 'acquisition_tier',
      assessment: { tier },
      confidence: 'medium',
      evidenceClaimIds: [evidenceClaimId],
      supersedesBeliefId,
    }),
  );
  return r.kernel.world.information.beliefs.at(-1)!;
};
