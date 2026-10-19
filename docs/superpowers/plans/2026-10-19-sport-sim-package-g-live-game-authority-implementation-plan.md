# Sport Sim — Package G Live Game Authority Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the accepted Package E/F football product into a resumable, deterministic live-game authority system with rare legitimate GM interventions, crash-safe continuation, Fast/Condensed/Full parity, and physical-iPhone acceptance without creating a second football engine.

**Architecture:** Introduce world model 6 with authoritative `gameSessions` and `gameInterventions` inside the existing football domain. Extract Package E complete-game composition into pure session/segment primitives that continue to call the one existing `resolvePlay`; route all mutation through `WorldKernel`; model intervention effects as prospective session directives over immutable pregame snapshots; keep Package F GameCast as presentation over committed live segments.

**Tech Stack:** TypeScript 7; Vitest 5.0.5; existing deterministic `WorldKernel`; Package B authority/mandates/protected constraints; Package C roster/contracts; Package D development/medical; Package E `resolvePlay`, game state, football selection, stats, injuries, workload ingress, GameCast and Sunday Proof; React 19.2.3; React Native 0.86.3; Expo SDK 57.0.30; Expo Router 57.0.27; Expo SQLite 57.0.4; Hermes parity scripts.

**Spec:** `docs/superpowers/specs/2026-10-19-sport-sim-package-g-live-game-authority-design.md`

## Scope decomposition ruling

Package G is one architectural subsystem: authoritative resumable game resolution plus the minimum product integration needed to expose that subsystem. Calibration, 32-club/century certification, league meta evolution, expanded playbook breadth, cloud/social and monetization remain separate later packages. The work is therefore one plan with vertical review gates rather than multiple specs.

## Execution baseline and worktree rule

- Canonical Package G design commit: `0da5e65 docs(package-g): design live game authority`.
- The current `package-e` worktree contains uncommitted Package F physical-acceptance diagnostics. Do not clean, reset, stash, include or overwrite those files during G execution.
- Before Task 1 implementation, use `superpowers:using-git-worktrees` to create an isolated `package-g-implementation` worktree from the committed G baseline. If later Package F physical-device testing finds a real defect, fix F in its owning branch/worktree first, then deliberately carry the verified correction into G.
- Package F is automated-green but not formally physically accepted until the deferred iPhone pass is recorded. Package G may proceed without falsely marking F accepted.

## Global Constraints

- `FootballWorld` remains the only authoritative world; `WorldKernel` remains the only authoritative committer.
- `resolvePlay(input, rng)` remains the one authoritative per-play football resolver. No live-mode resolver, Fast Sim resolver or UI resolver may be added.
- World RNG remains the only gameplay RNG source. No `Math.random()`, wall-clock entropy or presentation RNG may influence football truth.
- Presentation speed, reveal density, watching, skipping, opening detail views, backgrounding and foregrounding consume zero gameplay RNG and issue no football command by themselves.
- Human and CPU organizations obey the same session, intervention, authority, medical, workload, roster and football legality rules.
- Pregame `GamePlanExecutionSnapshot` and `GameDayDesignation` records remain immutable. Live changes are prospective session directives only.
- Medical truth remains Package D truth. Hard non-clearance is never overridable by game importance or UI convenience.
- Ordinary product UI may not expose latent capability, latent healing truth, raw RNG rolls, debug margins, opponent-private state, universal OVR, fixed potential or a live “best option” meter.
- A normal game may create zero human-facing interventions. No engagement/drama generator may manufacture prompts.
- A committed football/intervention boundary cannot be rerolled by reload, force-close, stale action or duplicate action.
- Existing A–F historical golden files are never rewritten. Model-6 current-model variants are added where the established golden policy requires them.
- Rejected commands consume no gameplay RNG and leave world, revision, event chain and known-command IDs unchanged.
- Use targeted RED/GREEN tests and relevant typecheck on every task. Full `npm run ci` only at explicit integration checkpoints unless a task changes a cross-cutting invariant that justifies an earlier full run.

## Review Focus

1. **Segmentation accidentally changes football:** uninterrupted and segmented execution with the same authoritative decisions must produce identical play facts, injuries, workload, stats and RNG progression.
2. **Crash/reload enables rerolls:** pending and resolved interventions, session state and RNG continuation must survive serialization/reload exactly; duplicate/stale attempts must be mutation-free.
3. **Live UI manufactures authority:** current rights/mandates/protected constraints must be revalidated when an intervention is resolved; advise-only actors never gain execute semantics.
4. **Same-day medical path leaks or bypasses Package D truth:** sideline assessment must be Package-D-owned, knowledge-safe, atomic with the trigger segment and incapable of overriding hard clearance.
5. **Fast Sim becomes a hidden gameplay modifier:** it may auto-resolve only through explicit recorded fallback/delegation policy; presentation mode itself cannot choose football outcomes.

---

## File structure map

New focused sim-core units:

- `packages/sim-core/src/gameSession.ts` — authoritative session/directive types, session validation and pure prospective football overlay helpers.
- `packages/sim-core/src/gameSegmentResolver.ts` — pure one-segment composition around existing `resolvePlay`, workload/medical ingress and causal recording.
- `packages/sim-core/src/gameInterventions.ts` — intervention types, trigger detection, legal action derivation and anti-repeat/material-change rules.
- `packages/sim-core/src/gameTimeMedical.ts` — Package-D-owned same-day sideline assessment seam for football-created episodes.
- `packages/sim-core/src/gameSessionPolicy.ts` — deterministic delegation/default/CPU resolution policy over legitimate organization-visible inputs.
- `packages/sim-core/src/gameSessionCommands.ts` — Start/Advance/Resolve live-session command routing; no presentation concerns.
- `packages/sim-core/src/packageGLiveGameView.ts` — knowledge/authority-safe read model for mobile Game Day/GameCast/interventions.
- `packages/sim-core/src/packageGScenario.ts`, `packageGScenarioRun.ts`, `packageGGoldenExpected.ts` — deterministic G evidence path.

Existing units modified rather than duplicated:

- `football.ts`, `world.ts`, `worldModel.ts`, `footballAudit.ts`, `footballCalendar.ts`, `footballCommands.ts`, `commandRouter.ts`, `gameResolver.ts`, `footballView.ts`, `sundayProof.ts`, `index.ts`.
- Package F read models and mobile `ProductSession`, Game Day/GameCast controllers/routes evolve to consume live sessions instead of resolved-only games.

### Task 1: World Model 6 and Lossless Package E Migration

**Files:**

- Modify: `packages/sim-core/src/football.ts`
- Modify: `packages/sim-core/src/worldModel.ts`
- Modify: `packages/sim-core/src/world.ts`
- Modify: `packages/sim-core/src/footballAudit.ts`
- Modify: `packages/sim-core/src/index.ts`
- Modify: `packages/sim-core/test/worldModelV5.test.ts`
- Create: `packages/sim-core/test/worldModelV6.test.ts`
- Create: `packages/sim-core/test/packageEWorldMigration.test.ts`
- Create: `fixtures/legacy/package-e-world-v5-snapshot.json`
- Modify: `fixtures/legacy/README.md`
- Modify: `fixtures/legacy/SHA256SUMS.txt`
- Modify: `packages/sim-core/test/legacyFixtureIntegrity.test.ts`
- Modify: `packages/sim-core/test/persistenceContract.test.ts`
- Modify: `packages/sim-core/src/goldenExpected.ts`
- Modify: `packages/sim-core/src/packageBGoldenExpected.ts`
- Modify: `packages/sim-core/src/packageCGoldenExpected.ts`
- Modify: `packages/sim-core/src/packageDGoldenExpected.ts`
- Modify: `packages/sim-core/src/packageEGoldenExpected.ts`
- Modify: `packages/sim-core/src/packageFGoldenExpected.ts`
- Create as generated current-model variants: `fixtures/golden/package-a-golden-v6.json`, `package-b-golden-v5.json`, `package-c-golden-v4.json`, `package-d-golden-v3.json`, `package-e-golden-v2.json`, `package-f-golden-v2.json`

**Interfaces:**

- `WORLD_MODEL_VERSION = 6`.
- Add `LegacyPackageEWorld` representing exact model-5 state.
- Add `PACKAGE_G_DOMAIN_STATE_KEYS` containing football `gameSessions` and `gameInterventions`; current football state contains eight collections total.
- `GameSession` and `GameIntervention` types are introduced with only persistence-shape fields needed by later tasks; no resolver behavior yet.
- `migrateLegacyPackageEWorld(world: LegacyPackageEWorld): FootballWorld` adds empty `gameSessions`/`gameInterventions`, changes only the model marker/current fingerprint semantics and creates no event/RNG draw.
- `requireCurrentWorld` explicitly chains A→B→C→D→E→G and recognizes genuine model 5 as legacy.
- `fingerprintWorld` domain version becomes 6; legacy fingerprint functions remain byte-identical.

- [ ] **Step 1: Capture the accepted model-5 Package E legacy fixture** from the committed pre-G state, record its SHA-256 in the legacy fixture manifest, and pin its accepted model-5 fingerprint before changing `WORLD_MODEL_VERSION`.
- [ ] **Step 2: Write RED model-6 tests** proving current worlds require the two new football collections, model 5 is no longer accepted as current, and future model versions still fail closed.
- [ ] **Step 3: Write RED migration tests** proving model-5 bytes/meaning for fixtures/designations/gamePlans/games/plays/causalLinks, RNG, revision, counters and event identity survive migration unchanged while the two new collections are empty.
- [ ] **Step 4: Run** `npx vitest run packages/sim-core/test/worldModelV5.test.ts packages/sim-core/test/worldModelV6.test.ts packages/sim-core/test/packageEWorldMigration.test.ts packages/sim-core/test/legacyFixtureIntegrity.test.ts` and require RED for missing model-6 support.
- [ ] **Step 5: Implement model-6 types/migration/fingerprint update** without changing any Package E football behavior.
- [ ] **Step 6: Extend football/world audits** so duplicate/invalid session or intervention identities fail current-world validation; empty collections remain valid for migrated E worlds.
- [ ] **Step 7: Run targeted model/audit/persistence tests and root typecheck**; require PASS.
- [ ] **Step 8: Generate only the required new current-model A–F golden variants** using existing versioned-golden tooling; update expected-constant paths to point at the new current-model variants, review diffs, and verify every historical golden remains untouched.
- [ ] **Step 9: Run the existing A–F golden checks** and require MATCH under their expected legacy/current-model contracts.
- [ ] **Step 10: Commit** `feat(package-g): add world model 6 live game state`.

### Task 2: Define GameSession State and Prospective Directive Overlay

**Files:**

- Create: `packages/sim-core/src/gameSession.ts`
- Modify: `packages/sim-core/src/football.ts`
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/gameSession.test.ts`
- Modify: `packages/sim-core/test/footballSelectionPrivacy.test.ts`

**Interfaces:**

- `GameSessionStatus = 'in_progress' | 'awaiting_intervention' | 'finalizing'`.
- `GameSessionDirective` is canonical prospective scope/effect data attached to a resolved intervention; initial effects support workload cap/removal, legal replacement-role preference and existing-contingency emphasis only.
- `createInitialGameSession(world, ruleset, fixtureId): { session: GameSession; gameId: RecordId; nextRecord: number }` validates Package E pregame legality and reserves stable session/game identity without consuming gameplay RNG.
- `footballForGameSession(world, session): FootballState` returns an ephemeral selection/resolution view composed from immutable designations/game plan plus resolved directives; it never mutates those source records.
- `gameSessionProblems(world, ruleset, session): readonly string[]` validates fixture identity, session status, game state, play sequence, RNG continuation identity, directive references and pending-intervention consistency.

- [ ] **Step 1: Write RED tests** for stable initial session/game identity, zero RNG change on creation, duplicate active session rejection and final-fixture rejection.
- [ ] **Step 2: Write RED overlay tests** proving a prospective directive affects only later selection availability/emphasis and leaves frozen pregame designations/game-plan bytes identical.
- [ ] **Step 3: Add privacy regression** proving overlay construction cannot carry private opponent truth or latent capability into selection views.
- [ ] **Step 4: Run targeted tests** and confirm RED.
- [ ] **Step 5: Implement session creation/validation/overlay helpers** using existing Package E legality functions rather than copying rules.
- [ ] **Step 6: Run targeted tests plus `footballSelectionPrivacy.test.ts` and typecheck**; require PASS.
- [ ] **Step 7: Commit** `feat(package-g): define resumable game session state`.

### Task 3: Extract the Pure Atomic Game Segment Resolver

**Files:**

- Create: `packages/sim-core/src/gameSegmentResolver.ts`
- Modify: `packages/sim-core/src/gameResolver.ts`
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/gameSegmentResolver.test.ts`
- Modify: `packages/sim-core/test/gameResolutionAtomicity.test.ts`
- Modify: `packages/sim-core/test/gameUsageWriteback.test.ts`
- Modify: `packages/sim-core/test/gameMedicalUsage.test.ts`

**Interfaces:**

- `resolveGameSegmentChange(world, ruleset, sessionId, boundaryPolicy): GameSegmentChange` resolves only from the stored session state and returns a local next-world candidate/event specs/segment facts without committing.
- The implementation repeatedly calls existing `resolvePlay`; Package E injury occurrence, usage evidence, medical episode creation, causal links and play persistence are composed in the same canonical order they have today.
- `GameSegmentBoundaryPolicy` is deterministic and initially supports `until_final` and test-only bounded `maxPlays`; intervention-aware stopping is added in Task 5.
- Segment failure restores local RNG and returns/throws before kernel mutation exactly like Package E complete-game atomicity.
- No `ResolvedPlayFact` is persisted twice; sequence continues from `session.gameState.playsResolved + 1`.

- [ ] **Step 1: Write RED one-play and multi-play segment tests** asserting exact play sequence, score/clock/workload progression and RNG count from a known accepted pregame state.
- [ ] **Step 2: Write RED split-vs-continuous test** resolving N plays in one segment versus the same N plays split across supported boundaries; compare canonical play facts, medical/workload facts and ending RNG state.
- [ ] **Step 3: Write RED fault-injection tests** where a later play/medical ingress fails and no partial segment state is returned as committed truth.
- [ ] **Step 4: Run targeted tests** and confirm RED.
- [ ] **Step 5: Extract Package E loop composition into `gameSegmentResolver.ts`** without changing `resolvePlay` or draw-family order.
- [ ] **Step 6: Refactor `gameResolver.ts` to consume the segment primitive internally** while preserving current complete-game behavior for now.
- [ ] **Step 7: Run targeted resolver/atomicity/usage/medical tests plus `playResolverRng.test.ts`**; require PASS.
- [ ] **Step 8: Commit** `refactor(package-g): extract deterministic game segments`.

### Task 4: Add Package-D-Owned Same-Day Game-Time Medical Assessment

**Files:**

- Create: `packages/sim-core/src/gameTimeMedical.ts`
- Modify: `packages/sim-core/src/medical.ts`
- Modify: `packages/sim-core/src/medicalCommands.ts` only for shared pure helpers/types if required; do not route a fake daily reassessment command.
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/gameTimeMedical.test.ts`
- Modify: `packages/sim-core/test/medicalKnowledgeBoundary.test.ts`
- Modify: `packages/sim-core/test/medicalAuthority.test.ts`

**Interfaces:**

- `assessFootballMedicalEpisodeAtGameTime(world, ruleset, input, rng?): GameTimeMedicalAssessmentChange` is a Package-D-owned pure composition seam used only for football-created open episodes during an active session.
- Input contains factual session/fixture/play/player/organization/episode identity and organization-visible context; it cannot accept arbitrary hidden severity/healing values from callers.
- Output may append legitimate medical report/recommendation/clearance-related facts needed for a sideline decision while preserving latent medical truth ownership.
- If uncertainty uses RNG, its named draw family/order is explicit and drawn from the same local session RNG after injury occurrence in a parity-tested position; otherwise consume zero new RNG.
- Hard `not_cleared`/load limits cannot be weakened by this seam.

- [ ] **Step 1: Write RED eligibility tests** rejecting non-football episodes, wrong fixture/play/player, closed episodes and calls outside an active session.
- [ ] **Step 2: Write RED knowledge tests** proving the returned organization-facing facts never expose structural severity, healing responsiveness or raw roll values.
- [ ] **Step 3: Write RED hard-clearance tests** proving no assessment can generate a legal “continue” action above a hard medical limit.
- [ ] **Step 4: Run targeted tests** and confirm RED.
- [ ] **Step 5: Implement the narrow pure seam** by reusing Package D medical vocabulary/authority helpers rather than the positive-elapsed-days `ReassessMedicalEpisode` command.
- [ ] **Step 6: Run game-time medical + existing medical authority/knowledge/reassessment tests and typecheck**; require PASS.
- [ ] **Step 7: Commit** `feat(package-g): add game-time medical assessment seam`.

### Task 5: Detect Rare Legitimate Interventions and Material-Change Boundaries

**Files:**

- Create: `packages/sim-core/src/gameInterventions.ts`
- Modify: `packages/sim-core/src/gameSegmentResolver.ts`
- Modify: `packages/sim-core/src/football.ts`
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/gameInterventions.test.ts`
- Create: `packages/sim-core/test/gameInterventionFrequency.test.ts`

**Interfaces:**

- `detectGameIntervention(world, ruleset, session, trigger): GameInterventionDraft | null` evaluates only committed/locally resolved modeled facts at a legal post-play/segment boundary.
- Initial trigger families are `medical_workload`, `emergency_personnel`, `organizational_directive`; no ordinary fourth-down/timeout/play-call trigger exists.
- A draft carries organization, source play/session, decision category, legitimate context refs, legal action vocabulary and fallback-policy requirement; it contains no optimum/win-probability field.
- `materiallyChangedFromPriorIntervention(...)` prevents repeat nagging when no medically/roster/role/context fact materially changed.
- `resolveGameSegmentChange` stops before further football draws when a new blocking intervention draft is created and persists the trigger facts and intervention atomically in its returned candidate world.

- [ ] **Step 1: Write RED trigger tests** for one deterministic medical/workload path, one emergency-personnel path and a normal game state that returns no intervention.
- [ ] **Step 2: Write RED rarity/material-change tests** proving the same unchanged usage condition cannot re-open the same decision every segment.
- [ ] **Step 3: Write RED disclosure tests** asserting no output key contains latent healing/capability/private-RNG/best-option data and source refs are sufficient to explain the trigger.
- [ ] **Step 4: Run targeted tests** and confirm RED.
- [ ] **Step 5: Implement detector + segment stop hook** with deterministic ordering when more than one candidate trigger exists at the same boundary.
- [ ] **Step 6: Run intervention/segment/medical tests and typecheck**; require PASS.
- [ ] **Step 7: Commit** `feat(package-g): detect live game interventions`.

### Task 6: Route Start, Advance and Resolve Commands Through WorldKernel

**Files:**

- Create: `packages/sim-core/src/gameSessionCommands.ts`
- Modify: `packages/sim-core/src/footballCommands.ts`
- Modify: `packages/sim-core/src/commandRouter.ts`
- Modify: `packages/sim-core/src/footballCalendar.ts`
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/gameSessionCommands.test.ts`
- Modify: `packages/sim-core/test/footballCalendar.test.ts`
- Modify: `packages/sim-core/test/kernel.test.ts`

**Interfaces:**

- Add authoritative commands:
  - `StartGameSession { fixtureId }`.
  - `AdvanceGameSession { sessionId }`.
  - `ResolveGameIntervention { interventionId, expectedInterventionRevision, actingPersonId, action }`.
- Start validates the same due-fixture/game-plan/designation legality Package E already requires, creates/reserves the session and stable game id, increments world revision through the kernel, emits an event and consumes zero gameplay RNG.
- Advance validates current session/intervention status before the first football draw and commits exactly one segment candidate from Task 3/5.
- Resolve revalidates intervention status, current authority/mandates/protected constraints and legal action membership; it records resolution/receipt/prospective directive but does not retroactively alter old play facts.
- `AdvanceDays` rejects crossing a due fixture that has no final game, including one with an active unfinished session.

- [ ] **Step 1: Write RED command-schema/authorization tests** for malformed IDs, unauthorized progression actors, duplicate start, stale session and pending-intervention advance.
- [ ] **Step 2: Write RED anti-duplicate tests** proving duplicate command IDs, stale world revisions and re-resolving an intervention preserve fingerprint/RNG/event-chain/known-command state.
- [ ] **Step 3: Write RED calendar test** proving an active session blocks logical time beyond its fixture until finalization.
- [ ] **Step 4: Run targeted tests** and confirm RED.
- [ ] **Step 5: Implement routing and command changes** using existing kernel commit semantics; do not introduce persistence writes outside the kernel/lifecycle path.
- [ ] **Step 6: Run session-command/calendar/kernel tests plus typecheck**; require PASS.
- [ ] **Step 7: Run integration checkpoint** `npm run ci`; require A–F checks green under model-6 expected variants before continuing.
- [ ] **Step 8: Commit** `feat(package-g): add authoritative live game commands`.

### Task 7: Resolve Medical/Workload Interventions Into Prospective Directives

**Files:**

- Modify: `packages/sim-core/src/gameInterventions.ts`
- Modify: `packages/sim-core/src/gameSessionCommands.ts`
- Modify: `packages/sim-core/src/gameSession.ts`
- Modify: `packages/sim-core/src/footballView.ts`
- Create: `packages/sim-core/test/gameMedicalIntervention.test.ts`
- Modify: `packages/sim-core/test/gameMedicalUsage.test.ts`
- Modify: `packages/sim-core/test/readinessUsage.test.ts`

**Interfaces:**

- Initial medical/workload actions are canonical intent values such as `protect_remove`, `reduce_usage`, `continue_within_clearance` only when each is legal from current facts.
- `legalGameInterventionActions(world, ruleset, intervention, actorPersonId)` re-derives legal actions; stored action lists are evidence/history, not trusted authorization.
- Resolution creates a prospective directive with explicit player/session/source-intervention scope and effective-from next play sequence; the resolved intervention stores immutable actor/authority/mandate/action/audit references as its live-game execution receipt rather than fabricating a Package-B proposal.
- `footballForGameSession` enforces directive workload caps/removal prospectively before future lineup selection; it cannot alter accumulated historical workload or clearance records.
- Staff recommendation, player preference, medical clearance and actual usage remain separately attributable in safe views.

- [ ] **Step 1: Write RED hard-limit tests**: not-cleared yields no continue option; capped clearance never permits a directive above the cap.
- [ ] **Step 2: Write RED causality tests** resolving two cloned pending-intervention worlds with two different legal actions; confirm divergence begins only after the intervention boundary and old ledger bytes remain equal.
- [ ] **Step 3: Write RED separation tests** proving recommendation/preference/clearance/usage remain distinct and no averaged risk score appears.
- [ ] **Step 4: Run targeted tests** and confirm RED.
- [ ] **Step 5: Implement medical/workload action derivation + prospective directive application**.
- [ ] **Step 6: Run medical-intervention, GameSession, readiness and existing game-medical tests**; require PASS.
- [ ] **Step 7: Commit** `feat(package-g): apply medical game day directives`.

### Task 8: Add Emergency Personnel and Existing-Contingency Directives

**Files:**

- Modify: `packages/sim-core/src/gameInterventions.ts`
- Modify: `packages/sim-core/src/gameSession.ts`
- Modify: `packages/sim-core/src/footballSelection.ts` only if the existing selection view lacks a clean supported-contingency input; prefer ephemeral projected `FootballState` first.
- Create: `packages/sim-core/test/gamePersonnelIntervention.test.ts`
- Modify: `packages/sim-core/test/footballSubstitutions.test.ts`
- Modify: `packages/sim-core/test/footballSelection.test.ts`

**Interfaces:**

- Emergency candidates come only from players already legally active/rostered and capable of filling a ruleset-supported role under existing role knowledge/formation legality.
- No intervention teaches role knowledge, creates roster membership or rewrites a designation.
- `replacement_role` directives may reorder/limit eligible existing depth choices from the next-play boundary forward; they cannot insert an otherwise illegal player.
- `contingency_emphasis` may change weights among concepts/personnel already present in the immutable committed plan; it cannot add an uncommitted concept or direct an individual snap.

- [ ] **Step 1: Write RED exhausted-replacement tests** proving no fabricated substitute appears when every eligible replacement is unavailable/over cap.
- [ ] **Step 2: Write RED legality tests** proving an inactive/non-rostered/unlearned-role player cannot be made legal by intervention choice.
- [ ] **Step 3: Write RED immutable-plan test** proving contingency emphasis changes only prospective projected selection weights and leaves `GamePlanExecutionSnapshot` canonical bytes unchanged.
- [ ] **Step 4: Run targeted tests** and confirm RED.
- [ ] **Step 5: Implement replacement/contingency directive semantics** with minimal changes to selection plumbing.
- [ ] **Step 6: Run substitution/selection/privacy/session tests and typecheck**; require PASS.
- [ ] **Step 7: Commit** `feat(package-g): add emergency personnel directives`.

### Task 9: Add Delegation, Fallback and CPU-Symmetric Intervention Policy

**Files:**

- Create: `packages/sim-core/src/gameSessionPolicy.ts`
- Modify: `packages/sim-core/src/gameSessionCommands.ts`
- Modify: `packages/sim-core/src/gameInterventions.ts`
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/gameSessionPolicy.test.ts`
- Create: `packages/sim-core/test/gameInterventionAuthority.test.ts`
- Modify: `packages/sim-core/test/footballSymmetry.test.ts`

**Interfaces:**

- `deriveGameInterventionResolutionPolicy(world, intervention, organizationId): GameInterventionPolicyResult` uses current authority grants, active mandates, protected constraints and legitimate organization-visible facts only.
- Result distinguishes `human_action_required | delegated_action | deterministic_fallback | blocked_no_policy` and identifies the legitimate actor/policy references.
- CPU organizations invoke the same legal action derivation and resolution vocabulary; their policy may choose among legal actions only from their own recorded inputs.
- A human viewer with `advise` only may inspect/give advice if represented but cannot execute; revocation between intervention creation and resolution causes revalidation failure or valid delegated handling, never authority invention.

- [ ] **Step 1: Write RED rights matrix tests** for propose/advise/approve/veto/execute combinations and active mandate narrowing.
- [ ] **Step 2: Write RED revocation test** creating a pending intervention then changing authority before resolution; old actor execution must reject without RNG/mutation.
- [ ] **Step 3: Write RED CPU symmetry test** proving the same intervention/legal-action derivation is used for CPU and human organizations with no omniscient input.
- [ ] **Step 4: Write RED missing-fallback test** proving auto/fast progression blocks instead of inventing a decision.
- [ ] **Step 5: Run targeted tests** and confirm RED.
- [ ] **Step 6: Implement policy derivation and command integration**.
- [ ] **Step 7: Run authority/symmetry/policy tests and typecheck**; require PASS.
- [ ] **Step 8: Commit** `feat(package-g): resolve live decisions through real authority`.

### Task 10: Reimplement Complete-Game Resolution as Session Orchestration

**Files:**

- Modify: `packages/sim-core/src/gameResolver.ts`
- Modify: `packages/sim-core/src/footballCommands.ts`
- Modify: `packages/sim-core/src/gameSessionPolicy.ts`
- Modify: `packages/sim-core/test/fastSimEquivalence.test.ts`
- Modify: `packages/sim-core/test/packageEPresentationEquivalence.test.ts`
- Create: `packages/sim-core/test/packageGSegmentationEquivalence.test.ts`
- Modify: `packages/sim-core/test/gameReconciliation.test.ts`

**Interfaces:**

- Existing `ResolveScheduledGame { fixtureId }` remains routable for compatibility/headless/Fast Sim but becomes orchestration over `createInitialGameSession`, segment advancement and deterministic policy resolution until final.
- `resolveScheduledGameChange(world, ruleset, fixtureId)` may remain as a public compatibility function, but its implementation must call the same session/segment primitives rather than maintain the old while-loop as a second engine.
- Auto orchestration stops with a player-safe/diagnostic failure if a human-owned blocking intervention lacks a valid fallback; it never chooses based on presentation mode.
- Final `FootballGameRecord`, statistics, causal links, observation claims, fixture finalization and RNG draw count preserve Package E meaning.

- [ ] **Step 1: Write RED equivalence test** from an accepted pregame state where no human intervention blocks: legacy expected football ledger/score/stats/injuries/workload/RNG identity must match session orchestration.
- [ ] **Step 2: Write RED segmentation invariance test** comparing one auto-resolution path with explicit Start→Advance segments using identical fallback decisions.
- [ ] **Step 3: Write RED blocking-fallback test** proving `ResolveScheduledGame` refuses rather than inventing a human choice when no policy exists.
- [ ] **Step 4: Run targeted tests** and confirm RED where compatibility still uses the old path.
- [ ] **Step 5: Replace the old complete-game composition loop** with session orchestration; delete duplicated composition code once parity is proven.
- [ ] **Step 6: Run Fast Sim/presentation/reconciliation/segment tests and typecheck**; require PASS.
- [ ] **Step 7: Run integration checkpoint** `npm run ci`; require every A–F golden/Hermes/iOS gate green under approved model-6 expectations.
- [ ] **Step 8: Commit** `refactor(package-g): unify fast sim and live game resolution`.

### Task 11: Harden Persistence, Replay, Recovery and Anti-Reroll Across Session Boundaries

**Files:**

- Modify: `packages/sim-core/src/persistence.ts`
- Modify: `packages/sim-core/src/replay.ts`
- Modify: `packages/sim-core/src/recovery.ts`
- Modify: `packages/sim-core/src/careerIntegrity.ts` only if session integrity requires explicit checks beyond current whole-world verification.
- Create: `packages/sim-core/test/packageGReplayRecovery.test.ts`
- Create: `packages/sim-core/test/gameSessionSaveScum.test.ts`
- Modify: `packages/sim-core/test/persistenceContract.test.ts`
- Modify: `packages/sim-core/test/replay.test.ts`
- Modify: `packages/sim-core/test/recovery.test.ts`

**Interfaces:**

- Existing snapshot persistence stores model-6 world state; no separate live-game database/cache becomes authoritative.
- Serialize/load at session start, pending intervention, post-intervention and final boundaries must resume through `WorldKernel.resume` with identical chain head/event count/known command IDs/RNG continuation.
- Replay of the same accepted command stream rebuilds the same session/intervention history and final fingerprint.
- Verified-snapshot recovery may restore an older committed boundary, but UI/presentation state never reconstructs authoritative football.

- [ ] **Step 1: Write RED boundary round-trip tests** serializing/loading at session start, pending intervention and post-resolution; assert canonical world equality, chain/event/known-command identity and unchanged allowed actions.
- [ ] **Step 2: Write RED force-close-before-decision test** proving the exact trigger/injury/score/clock/RNG and intervention id survive lifecycle recreation.
- [ ] **Step 3: Write RED force-close-after-decision test** proving the resolved intervention cannot reopen or be changed after reload.
- [ ] **Step 4: Write RED replay test** rebuilding a complete live game from command/event history and matching final model-6 fingerprint.
- [ ] **Step 5: Run targeted persistence/replay/recovery tests** and confirm RED where model-6 live boundaries are unsupported.
- [ ] **Step 6: Extend persistence/replay/recovery validation minimally**; keep snapshot integrity whole-world and fail closed on malformed live-session state.
- [ ] **Step 7: Run targeted tests plus existing Package D/E replay-recovery suites and typecheck**; require PASS.
- [ ] **Step 8: Commit** `test(package-g): harden live game recovery and anti-reroll`.

### Task 12: Add Knowledge-Safe Package G Live Game Read Models

**Files:**

- Create: `packages/sim-core/src/packageGLiveGameView.ts`
- Modify: `packages/sim-core/src/packageFGameDayView.ts`
- Modify: `packages/sim-core/src/packageFPostgameView.ts` only where final-session references improve continuity; preserve existing postgame semantics.
- Modify: `packages/sim-core/src/gameCast.ts`
- Modify: `packages/sim-core/src/sundayProof.ts` only for source-link support to intervention/decision receipts.
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/packageGLiveGameView.test.ts`
- Modify: `packages/sim-core/test/packageFGameDayView.test.ts`
- Modify: `packages/sim-core/test/sundayProofDisclosure.test.ts`

**Interfaces:**

- `buildPackageGLiveGameView(world, viewer, fixtureId, ruleset): PackageGLiveGameView` returns one of `pregame | live | decision | final` with score/period/clock/down-distance/field position, committed available frames, session status and legitimate viewer actions.
- Decision view shows what happened, source facts/known context, whose decision it is, attributed medical/staff/player views, legal actions and disabled-action reasons; no hidden optimum/counterfactual probability.
- Viewer without decision authority sees explanation/status but no execute affordance.
- GameCast frames may read plays from an unfinished session's committed ledger; presentation remains pure and ordered.
- Sunday Proof may cite a resolved intervention/decision receipt only when a real causal link supports it.

- [ ] **Step 1: Write RED knowledge-leak tests** asserting no latent development/medical/private-opponent/RNG/debug values appear in live or decision views.
- [ ] **Step 2: Write RED authority-view tests** for execute, advise-only, delegated and blocked states.
- [ ] **Step 3: Write RED unfinished-GameCast tests** showing committed live plays in stable order without requiring a final `FootballGameRecord`.
- [ ] **Step 4: Write RED causal-disclosure test** proving an intervention is never credited in Sunday Proof without retained source ids.
- [ ] **Step 5: Run targeted tests** and confirm RED.
- [ ] **Step 6: Implement pure read models** by composing existing knowledge/authority/medical/football helpers; never expose `GameSession` raw internals directly to routes.
- [ ] **Step 7: Add purity assertions** proving every view leaves world fingerprint/RNG unchanged.
- [ ] **Step 8: Run targeted view/GameCast/Sunday Proof tests and typecheck**; require PASS.
- [ ] **Step 9: Commit** `feat(package-g): add safe live game read models`.

### Task 13: Evolve ProductSession and Mobile Game Controllers for Live Sessions

**Files:**

- Modify: `apps/mobile/src/product/ProductSession.ts`
- Modify: `apps/mobile/src/game/gameDayController.ts`
- Modify: `apps/mobile/src/game/gameCastController.ts`
- Create: `apps/mobile/src/game/gameInterventionController.ts`
- Modify: `apps/mobile/src/preferences/productPreferences.ts` only if live-handling preference needs an explicit non-authoritative mode; do not encode football policy as UI-only state.
- Modify: `apps/mobile/test/productSession.test.ts`
- Modify: `apps/mobile/test/gameDayController.test.ts`
- Modify: `apps/mobile/test/gameCastController.test.ts`
- Create: `apps/mobile/test/gameInterventionController.test.ts`

**Interfaces:**

- `ProductSession.liveGame(fixtureId)` wraps `buildPackageGLiveGameView`.
- `startLiveGame(fixtureId)` submits `StartGameSession` exactly once when legal.
- `advanceLiveGame(sessionId)` submits one `AdvanceGameSession`; it never loops invisibly across a human-owned unresolved intervention in Full/Condensed mode.
- `resolveLiveIntervention(interventionId, expectedInterventionRevision, action)` submits one authoritative intervention-resolution command as the selected GM and surfaces current authority rejection safely.
- `fastSimDueGame(fixtureId)` uses `ResolveScheduledGame` compatibility orchestration; presentation preference itself remains non-authoritative.
- Playback controller owns only reveal cursor/playback/speed/mode. It cannot submit simulation commands.

- [ ] **Step 1: Write RED ProductSession tests** proving start/advance/resolve command counts, actor identity and no duplicate start after reload.
- [ ] **Step 2: Write RED controller tests** proving playback/skip/speed/background/detail-navigation events submit zero authoritative commands.
- [ ] **Step 3: Write RED intervention-controller tests** for loading, choose-action, stale rejection, delegated/read-only state and retry after refreshed projection.
- [ ] **Step 4: Run targeted mobile tests** and confirm RED.
- [ ] **Step 5: Implement ProductSession/controller APIs** without exposing raw `FootballWorld` or `GameSession` to route components.
- [ ] **Step 6: Run targeted mobile tests and `npm run typecheck --workspace @sport-sim/mobile`**; require PASS.
- [ ] **Step 7: Commit** `feat(package-g): connect product session to live games`.

### Task 14: Build the Live GameCast and Decision Experience on iPhone

**Files:**

- Modify: `apps/mobile/app/game/[fixtureId]/index.tsx`
- Modify: `apps/mobile/app/game/[fixtureId]/cast.tsx`
- Modify: `apps/mobile/app/game/[fixtureId]/postgame.tsx`
- Create: `apps/mobile/src/game/GameInterventionSheet.tsx`
- Create: `apps/mobile/src/game/LiveGameSituation.tsx`
- Modify: `apps/mobile/src/game/postgamePresenter.ts`
- Modify: `apps/mobile/src/accessibility/semanticLabels.ts`
- Create: `apps/mobile/test/liveGameNavigation.test.ts`
- Modify: `apps/mobile/test/accessibilitySemantics.test.ts`

**Interfaces:**

- Game Day offers `Fast Sim`, `Condensed GameCast`, `Full GameCast` using existing preference vocabulary; choosing a presentation mode does not itself submit a football command.
- Full/Condensed start or resume the authoritative session, reveal only committed frames and request the next segment only when presentation catches up to the current committed boundary.
- A pending human-owned intervention suspends further authoritative advancement and presents a dedicated decision surface with situation, source context, authority owner, attributed views, legal actions and disabled reasons.
- Opening player/medical context and returning restores the same live fixture/session/decision and presentation anchor.
- Reduce Motion uses manual/static progression rather than animation-dependent meaning. VoiceOver order is situation → trigger/context → attributed views → legal actions → consequences/constraints.
- Backgrounding stops playback only; foregrounding refreshes authoritative view and never submits an automatic football command.

- [ ] **Step 1: Write RED navigation/controller test** starting live GameCast, opening player context during a pending decision, returning and preserving fixture/intervention/reveal anchor without duplicate command submission.
- [ ] **Step 2: Write RED accessibility tests** for decision ownership, medical constraint, disabled option and legal-action labels; no state may require color alone.
- [ ] **Step 3: Implement live Game Day and committed-segment GameCast** with score/period-clock/possession/down-distance/field anchor always recoverable.
- [ ] **Step 4: Implement `GameInterventionSheet`** with attributed facts and authority-safe actions; no urgency countdown unless future authoritative rules create one.
- [ ] **Step 5: Implement continuation/postgame transition**: after decision, resume exact session; after finalization, open existing Package F postgame/Sunday Proof.
- [ ] **Step 6: Run targeted mobile tests, mobile typecheck and** `npm run export:ios`; require PASS.
- [ ] **Step 7: Run integration checkpoint** `npm run ci`; require A–F plus all current G tests green.
- [ ] **Step 8: Commit** `feat(package-g): build live gamecast decisions`.

### Task 15: Add Performance, Storage and Torture Gates

**Files:**

- Create: `packages/sim-core/test/packageGSessionTorture.test.ts`
- Create: `packages/sim-core/test/packageGStorageMetrics.test.ts`
- Create: `packages/sim-core/test/packageGMemoryStress.test.ts`
- Modify: `packages/sim-core/test/footballStorageMetrics.test.ts` only for shared metric helpers if useful.
- Create: `apps/mobile/test/liveGamePerformance.test.ts`
- Modify: `apps/mobile/src/performance/projectionMetrics.ts`

**Interfaces:**

- Metrics report average/p95 authoritative segments per game, intervention frequency, events/game, serialized bytes/game and Fast Sim throughput relative to the frozen Package E/F baseline fixture.
- Stress resolves at least 100 consecutive synthetic game sessions in one process and verifies no retained private trace/session object growth pattern beyond authoritative history growth.
- Long regulation/overtime path must terminate within existing/max-play guards and reconcile final score/stats/RNG exactly once.
- Presentation stress changes speed/mode, backgrounds/foregrounds, skips and inspects detail repeatedly while asserting authoritative fingerprint/RNG remain unchanged until an explicit live command is submitted.
- Physical-device performance target remains warm local content <250ms normally and repeatable >500ms as a review blocker; automated developer-machine thresholds are documented and deterministic, not silently relaxed.

- [ ] **Step 1: Write torture cases** for no-intervention equivalence, medical interruption, different-choice divergence, duplicate/stale spam, authority revocation, CPU symmetry, overtime and exhausted replacements.
- [ ] **Step 2: Add storage metrics** and pin a reviewable baseline/ceiling for segments/events/serialized bytes; if routine drive checkpoints create material bloat, remove them and retain intervention/final checkpoints unless recovery evidence proves otherwise.
- [ ] **Step 3: Add 100+ session stress run** with bounded heap/object counters available in the test environment; private traces must not accumulate outside each segment.
- [ ] **Step 4: Add mobile presentation-purity/performance test** around live read-model refresh and playback operations.
- [ ] **Step 5: Run targeted torture/storage/performance suites twice** and require stable results.
- [ ] **Step 6: Fix only root causes exposed by the gates**; do not tune goldens/thresholds to hide a regression.
- [ ] **Step 7: Run root typecheck and `git diff --check`**; require PASS.
- [ ] **Step 8: Commit** `test(package-g): add live game torture gates`.

### Task 16: Add Package G Canonical Scenario, Node/Hermes Parity and Final Evidence Hooks

**Files:**

- Create: `packages/sim-core/src/packageGScenario.ts`
- Create: `packages/sim-core/src/packageGScenarioRun.ts`
- Create: `packages/sim-core/src/packageGGoldenExpected.ts`
- Modify: `packages/sim-core/src/index.ts`
- Create: `packages/sim-core/test/packageGScenario.test.ts`
- Modify: `packages/headless/src/bin.ts`
- Create: `scripts/hermes/entryPackageG.ts`
- Modify: `scripts/hermes-golden.mjs`
- Modify: `package.json`
- Create: `fixtures/golden/package-g-golden-v1.json`
- Create: `apps/mobile/src/diagnostics/packageGJudgement.ts`
- Modify: `apps/mobile/src/diagnostics/goldenDiagnostics.ts`
- Modify: `apps/mobile/app/diagnostics.tsx`
- Create: `apps/mobile/test/packageGDiagnostics.test.ts`

**Interfaces:**

- `runPackageGScenario()` starts from the accepted synthetic football seed/ruleset and exercises: pregame → session start → deterministic segment → at least one legitimate intervention boundary → explicit authoritative resolution → reload/resume boundary → final game → safe live/postgame projections.
- Scenario result pins world model 6, fingerprint, event-chain head, ending RNG identity/draw count, session/intervention ids, final score/play count, ledger/statistics hashes and reload-continuation equality.
- Add scripts `golden:package-g:check`, `golden:package-g:write`, `hermes:package-g:check`; root `ci` runs G after A–F and before iOS export.
- Diagnostic judgement exposes only safe parity facts; no raw medical truth, latent capability or private trace values.

- [ ] **Step 1: Write RED scenario test** for deterministic repeated runs, reload equality and presentation purity around the canonical intervention path.
- [ ] **Step 2: Implement scenario runner through production commands/session/read-model APIs only**; no test-only mutation shortcuts in the accepted path.
- [ ] **Step 3: Intentionally generate `package-g-golden-v1.json`** with `npm run golden:package-g:write`; review every field/diff before accepting.
- [ ] **Step 4: Run G golden twice and Hermes G twice**; require byte-identical MATCH output.
- [ ] **Step 5: Add diagnostics judgement/tests** for MATCH and deliberate fingerprint/session/intervention drift without exposing hidden truth.
- [ ] **Step 6: Run complete fresh** `npm run ci`; require all A–G tests, typechecks, lint, format, versioned goldens, Hermes parity and iOS export green.
- [ ] **Step 7: Commit** `test(package-g): add live game parity scenario`.

### Task 17: Physical iPhone Acceptance and Package G Handoff Evidence

**Files:**

- Create: `docs/release/PACKAGE_G_ACCEPTANCE.md`
- Create: `docs/handoff/PACKAGE_G_START_HERE.md`
- Modify only if real evidence requires: Package F/G mobile game screens, diagnostics or existing launcher helper; do not replace working Expo plumbing gratuitously.

**Interfaces:**

- Physical acceptance covers live session start; Full GameCast across multiple committed boundaries; legitimate intervention; player/medical drill-in and return; resolve intervention; background/reopen before and after decision; Condensed mode; legal skip; final/postgame/Sunday Proof; no duplicate resolution; Reduce Motion; VoiceOver; warm navigation/resume responsiveness.
- Acceptance records exact Package G Node/Hermes golden values and device observations.
- Any reroll, duplicate decision, authoritative mismatch, inaccessible critical action, latent-truth leak, presentation-caused football mutation or repeatable warm path >500ms blocks acceptance.
- Package F acceptance remains a separate evidence artifact. If it is still pending when G reaches this task, run the outstanding F physical flows first or alongside G and record each package honestly; do not retroactively claim F accepted without its pass.

- [ ] **Step 1: Run complete CI fresh** and record exact Package G canonical values before device testing.
- [ ] **Step 2: Launch the production shell on the physical iPhone** using the existing approved launcher/worktree path and execute every G physical flow above.
- [ ] **Step 3: Force-close/background at both pending and resolved intervention boundaries**; confirm no reroll/reopened decision and exact committed state on resume.
- [ ] **Step 4: Perform Reduce Motion and VoiceOver passes** over live situation, source context and all legal decision actions.
- [ ] **Step 5: Measure warm live-game resume/navigation responsiveness** and investigate any repeatable blocker rather than documenting it away.
- [ ] **Step 6: Fix defects in their owning task/files and rerun affected targeted gates plus full CI before acceptance.**
- [ ] **Step 7: Write `PACKAGE_G_ACCEPTANCE.md` and `PACKAGE_G_START_HERE.md`** with evidence, limitations, later-package deferrals and any verified F carry-forward correction.
- [ ] **Step 8: Run final** `git diff --check; npm run ci` and require exit 0.
- [ ] **Step 9: Commit** `evidence(package-g): record live game acceptance gates` and push only after verification.

## Implementation sequencing and verification cadence

Tasks execute strictly 1 → 17 because model/session interfaces are intentionally upstream of commands/policy/product work.

- Every task: targeted RED → confirm expected failure → minimal GREEN implementation → targeted suite + relevant typecheck → focused commit.
- Full `npm run ci`: after Tasks 6, 10, 14, 16 and 17.
- iOS export: Tasks 14, 16 and any earlier task that materially changes mobile routing/native-facing code.
- Golden updates: only Task 1's required model-6 current-model variants and Task 16's new Package G golden. Any other unexpected authoritative golden drift stops execution for root-cause review.
- No full-CI loop after every tiny edit. Batch local implementation and use the explicit integration gates above.
- Before claiming a task complete, apply the spec's ten-question final design test and `superpowers:verification-before-completion` when making completion claims.
- Major branch completion receives `superpowers:requesting-code-review` before merge/push acceptance.

## Explicit non-goals during G execution

- Do not add human per-play offensive/defensive play calling.
- Do not add ordinary fourth-down, timeout or clock-management prompts to the GM.
- Do not add empirical NFL calibration or tune synthetic outcome distributions merely because G exposes more live-game visibility.
- Do not add 32-team/century certification, league meta evolution, cloud/accounts/community, monetization or App Store launch work.
- Do not turn GameCast playback state into authoritative simulation state.
- Do not introduce a second SQLite/table truth for unfinished games; authoritative session state lives in `FootballWorld` snapshots.
- Do not “solve” missing fallback policy with a hidden default selected from presentation mode.

## Plan self-review result

Coverage map:

- Spec §§1–4 (product intent, chosen direction, inheritance, scope) → Global Constraints, non-goals and Tasks 5–14.
- §§5–7 (lifecycle, segment atomicity, persistence cadence) → Tasks 2–3, 6, 10–11, 15.
- §§8–10 (world model/session/intervention contracts) → Tasks 1–2, 5–6.
- §§11–15 (intervention philosophy/families/authority/CPU symmetry) → Tasks 4–9.
- §§16–19 (Fast/Condensed/Full, delegation, anti-reroll, presentation separation) → Tasks 9–14.
- §§20–23 (finalization, Package F integration, UX friction, recovery) → Tasks 10–14.
- §§24–28 (performance, determinism, torture, iPhone/evidence) → Tasks 15–17.
- §§29–33 (sequencing, later boundary, final design test, ambiguity rulings) → sequencing rules and Tasks 1–17.

Self-review findings resolved before plan review:

- Model 5 is explicitly preserved as `LegacyPackageEWorld`; migration is not an in-place shape relaxation.
- The complete-game path is explicitly replaced by session orchestration after parity tests; the old loop is not kept as a hidden second engine.
- Pregame snapshots remain immutable; directives are prospective and effective from an explicit later play sequence.
- Same-day sideline assessment is a Package-D-owned seam and does not misuse `ReassessMedicalEpisode`.
- Fast Sim blocks when a human-owned intervention lacks a recorded fallback instead of inventing a decision.
- Model-6 live state is stored only in the authoritative world; no presentation/SQLite side channel can rebuild football truth.
- F's currently uncommitted physical-acceptance diagnostics are protected by starting G in a new worktree.
- Physical F acceptance and physical G acceptance remain honest, separate gates.

The plan intentionally does **not** preselect routine end-of-drive commits. Task 15 measures recovery/event/storage behavior; the implementation keeps the minimum durable boundary set unless evidence proves routine drive checkpoints are worth their long-save cost.
