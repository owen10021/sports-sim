import { describe, expect, it } from 'vitest';
import {
  WorldKernel,
  buildPackageFGameDayView,
  fingerprintWorld,
  recordId,
  type PackageFViewer,
} from '../src/index';
import {
  E_FIXTURE_1,
  E_PREGAME,
  NF,
  NF_COACH,
  nf,
} from './support/packageEHarness';
import { RULESET, selectionWorld } from './support/footballSelectionHarness';
import { okResult, runnerFor, type Runner } from './support/orgHarness';

const GM_VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF.gm,
};
const COACH_VIEWER: PackageFViewer = {
  organizationId: NF.org,
  actorPersonId: NF_COACH,
};
const FIXTURE_ID = recordId(E_FIXTURE_1);

const gameDayRunner = (): Runner =>
  runnerFor(
    WorldKernel.fromGenesis(
      { ...selectionWorld(), simDate: E_PREGAME },
      RULESET,
    ),
  );

const addMedicalRecommendation = (
  runner: Runner,
  playerId = nf(1),
): { readonly episodeId: string; readonly playerId: string } => {
  okResult(
    runner.run({
      type: 'CreateMedicalEpisode',
      playerId,
      conditionKey: 'synthetic_game_day_knee',
      onsetAt: E_PREGAME,
      sourceKind: 'synthetic_test',
      affectedActionKeys: ['burst'],
      initialStructuralSeverityBp: 9000,
      recoveryResponsivenessBp: 1000,
      baselineReinjuryRiskBp: 9000,
    }),
  );
  const episodeId = runner.kernel.world.medical.episodes.at(-1)!.id;
  okResult(runner.run({ type: 'AdvanceDays', days: 1 }));
  okResult(
    runner.run({
      type: 'ReassessMedicalEpisode',
      episodeId,
      organizationId: NF.org,
      evaluatorPersonId: NF.owner,
    }),
  );
  const report = runner.kernel.world.medical.reports.at(-1)!;
  okResult(
    runner.run({
      type: 'RecordMedicalRecommendation',
      organizationId: NF.org,
      actingPersonId: NF.owner,
      episodeId,
      participation: 'out',
      maxLoadUnits: 0,
      basisClaimIds: [...report.evidenceClaimIds],
      basisBeliefIds: [report.beliefId],
    }),
  );
  return { episodeId, playerId };
};

const commitOutClearance = (
  runner: Runner,
  episodeId: string,
  playerId: string,
): void => {
  okResult(
    runner.run({
      type: 'SubmitProposal',
      organizationId: NF.org,
      actingPersonId: NF.owner,
      category: 'medical_clearance',
      subjects: [{ kind: 'entity', id: playerId }],
      termsType: 'medical_clearance_v1',
      terms: {
        episodeId,
        playerId,
        participation: 'out',
        maxLoadUnits: 0,
      },
      requiredApproverPersonIds: [],
      expiresAt: null,
      contingencies: {},
    }),
  );
  const proposal = runner.kernel.world.decisions.proposals.at(-1)!;
  okResult(
    runner.run({
      type: 'CommitMedicalClearanceProposal',
      proposalId: proposal.id,
      actingPersonId: NF.owner,
      expectedRevision: proposal.revision,
      beliefIds: [],
      evidenceClaimIds: [],
      rationale: { source: 'package_f_game_day_test' },
    }),
  );
};

describe('Package F Game Day view', () => {
  it('keeps a medical recommendation as advice, not a legal blocker', () => {
    const runner = gameDayRunner();
    const { playerId } = addMedicalRecommendation(runner);
    const view = buildPackageFGameDayView(
      runner.kernel.world,
      GM_VIEWER,
      FIXTURE_ID,
      RULESET,
    );

    expect(
      view.warnings.some(
        (warning) =>
          warning.kind === 'medical_recommendation' &&
          warning.playerId === playerId,
      ),
    ).toBe(true);
    expect(
      view.blockingProblems.some(
        (problem) =>
          problem.kind === 'medical_clearance' && problem.playerId === playerId,
      ),
    ).toBe(false);
  });

  it('treats a committed hard clearance as law for an active designee', () => {
    const runner = gameDayRunner();
    const { episodeId, playerId } = addMedicalRecommendation(runner);
    commitOutClearance(runner, episodeId, playerId);

    const view = buildPackageFGameDayView(
      runner.kernel.world,
      GM_VIEWER,
      FIXTURE_ID,
      RULESET,
    );
    expect(
      view.blockingProblems.some(
        (problem) =>
          problem.kind === 'medical_clearance' && problem.playerId === playerId,
      ),
    ).toBe(true);
  });

  it('does not give the GM the head coach execute right', () => {
    const world = selectionWorld();
    const gm = buildPackageFGameDayView(world, GM_VIEWER, FIXTURE_ID, RULESET);
    const coach = buildPackageFGameDayView(
      world,
      COACH_VIEWER,
      FIXTURE_ID,
      RULESET,
    );

    expect(
      gm.authorityContext.actions.find(
        (action) => action.id === 'commit_game_day_activation',
      ),
    ).toMatchObject({ enabled: false, disabledReason: 'missing_right' });
    expect(gm.availableActions).not.toContain('commit_game_day_activation');
    expect(
      coach.authorityContext.actions.find(
        (action) => action.id === 'commit_game_day_activation',
      ),
    ).toMatchObject({ enabled: true, disabledReason: null });
    expect(coach.availableActions).toContain('commit_game_day_activation');
  });

  it('is a pure projection that consumes no RNG and changes no fingerprint', () => {
    const world = selectionWorld();
    const fingerprint = fingerprintWorld(world);
    const draws = world.rng.draws;
    const first = buildPackageFGameDayView(
      world,
      GM_VIEWER,
      FIXTURE_ID,
      RULESET,
    );
    const second = buildPackageFGameDayView(
      world,
      GM_VIEWER,
      FIXTURE_ID,
      RULESET,
    );

    expect(second).toEqual(first);
    expect(fingerprintWorld(world)).toBe(fingerprint);
    expect(world.rng.draws).toBe(draws);
    expect(JSON.stringify(first)).not.toMatch(/rngDraw|traceHash|capabilit/i);
  });
});
