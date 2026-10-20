# R2A Production Universe & Visual Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a deterministic August 5, 2026 preseason reference/content pipeline, add real preseason roster-limit mechanics, compile a rights-safe recognizable 32-club fictional universe, and prove persistent people/club identity in real mobile surfaces.

**Architecture:** Reference facts live outside sim-core in a provenance-bearing development package. A deterministic content compiler converts that snapshot into rights-safe fictional league content and persistent visual identity. sim-core changes only where the preseason/contract audits prove an authoritative rule capability is missing; production content then enters through a dedicated seed adapter without modifying frozen Package A-F scenarios.

**Tech Stack:** TypeScript 7, Node 22, npm workspaces, Vitest, React Native/Expo 57, existing canonical hashing/deterministic RNG utilities, Playwright visual QA.

**Spec:** `docs/superpowers/specs/2026-10-20-sport-sim-r2a-production-universe-identity-design.md`

## Global Constraints

- Canonical reference instant is exactly `2026-08-05 23:59:59 America/New_York`.
- Career starts before the August 6 Hall of Fame Game and before final roster reduction.
- Expanded preseason roster must be gameplay; importer must not pre-resolve the August 30 cut to 53.
- Existing Package A-F goldens/read-model hash remain unchanged.
- No universal real-player OVR/fixed potential is imported or derived for product display.
- `sim-core` must not depend on official names, logos, faces or reference-source IDs.
- Commercial league content is rights-safe fictional presentation; reference mappings stay development-side.
- Content compilation is deterministic and checksum-stable.
- Portrait identity is persistent across trade/save/reload; team context may change, face identity may not.
- No runtime web scraping.
- Missing contract/rule concepts become explicit design findings, never silent lossy transforms.
- Full runtime 3D is out of scope; 2D/2.5D identity is the production path.

## Review Focus

- **Date-boundary inputs:** Aug. 29 vs Aug. 30 must select the correct roster limit with no timezone ambiguity.
- **Legacy manifests:** rulesets without new roster-limit windows must parse and behave byte-identically to current frozen fixtures.
- **Historical-source conflicts:** conflicting roster/contract facts must surface unresolved provenance instead of last-write-wins behavior.
- **Identity collisions:** fictional names/visual seeds must remain unique/stable across thousands of people and repeated compilation.
- **Asset failure/performance:** missing portrait parts or slow portrait rendering must fall back safely without roster scroll jank or hidden-state leakage.

---

### Task 1: Create reference-data package and frozen snapshot contract

**Files:**

- Create: `packages/reference-data/package.json`
- Create: `packages/reference-data/tsconfig.json`
- Create: `packages/reference-data/src/types.ts`
- Create: `packages/reference-data/src/manifest.ts`
- Create: `packages/reference-data/src/canonicalSnapshot.ts`
- Create: `packages/reference-data/src/index.ts`
- Create: `packages/reference-data/test/snapshotContract.test.ts`
- Modify: `package-lock.json`

**Interfaces:**

- Produces `ReferenceSnapshotV1`, `ReferenceSourceFactV1`, `ReferencePlayerV1`, `ReferenceClubV1`, `ReferenceContractV1`, `ReferenceSourceManifestV1`.
- Produces `parseReferenceSnapshotV1(value: unknown): ReferenceSnapshotV1`.
- Produces `hashReferenceSnapshot(snapshot: ReferenceSnapshotV1): string` using canonical JSON semantics.

- [ ] Write RED tests that require the exact cutoff string, 32 unique club slots for a complete snapshot, provenance on every material fact, rejection of post-cutoff effective facts, rejection of duplicate player membership, and stable canonical hash.
- [ ] Run `npm test -- packages/reference-data/test/snapshotContract.test.ts` and preserve the expected failures.
- [ ] Implement the package/types/parser/hash with no network code.
- [ ] Run the targeted test, package typecheck, root typecheck and `git diff --check`.
- [ ] Commit `feat(reference-data): define preseason snapshot contract`.

### Task 2: Add date-aware roster-capacity windows without changing legacy behavior

**Files:**

- Modify: `packages/sim-core/src/economy.ts`
- Modify: `packages/sim-core/src/roster.ts`
- Test: `packages/sim-core/test/transactionRules.test.ts`
- Create: `packages/sim-core/test/preseasonRosterLimits.test.ts`
- Test: existing Package A-F golden/parity suites

**Interfaces:**

- Add optional `rosterLimitWindows` to `TransactionSeasonRules`.
- Define `RosterLimitWindow` with `startDate`, `endDate`, `activeRosterLimit`, `reserveRosterLimit`, `practiceSquadLimit`.
- Produce `rosterLimitsForDate(tx: TransactionRulesV1, date: string)`.
- `rosterCapacity(...)` consumes the effective date-aware limits.

- [ ] Write RED tests for Aug. 5 active limit 90, Aug. 29 active limit 90, Aug. 30 active limit 53, non-overlapping windows, uncovered-window fallback, and legacy ruleset byte-equivalence.
- [ ] Run targeted tests and confirm failures are capability gaps, not fixture mistakes.
- [ ] Implement optional-window parsing/validation and date selection; old manifests omit the field and retain current serialization/behavior.
- [ ] Run transaction/roster/acquisition tests plus Package A-F goldens and Package F recovery parity.
- [ ] Commit `feat(sim-core): support preseason roster limit windows`.

### Task 3: Model final cutdown and practice-squad opening as authoritative calendar pressure

**Files:**

- Create: `packages/sim-core/src/rosterCalendar.ts`
- Modify: `packages/sim-core/src/rosterCommands.ts`
- Modify: `packages/sim-core/src/commandRouter.ts` only if a dedicated cutdown command is required after test design
- Create: `packages/sim-core/test/preseasonCutdown.test.ts`
- Create: `packages/sim-core/test/preseasonCutdownSymmetry.test.ts`

**Interfaces:**

- Produce `rosterComplianceAt(world, organizationId, date)` with limit/count/excess by status.
- Produce deterministic cutdown decision inputs using only organization-legitimate views.
- No automatic release may read latent capabilities or a universal value oracle.

- [ ] Write RED tests proving a club may carry the preseason limit before Aug. 30, becomes noncompliant at cutdown if above 53, can legally reduce by existing release/waiver paths, and can establish practice-squad membership only after the applicable opening window.
- [ ] Add CPU/user symmetry tests proving the same legality/information boundaries.
- [ ] Implement the smallest calendar/compliance layer needed; reuse existing release, waiver and roster-status commands rather than creating a second transaction system.
- [ ] Run targeted roster/waiver/market/acquisition suites and frozen goldens.
- [ ] Commit `feat(sim-core): add preseason roster compliance`.

### Task 4: Build historical roster/transaction reconstruction and discrepancy reporting

**Files:**

- Create: `packages/reference-data/src/reconcile.ts`
- Create: `packages/reference-data/src/sourceManifest.ts`
- Create: `packages/reference-data/src/transactionReplay.ts`
- Create: `packages/reference-data/test/reconcile.test.ts`
- Create: `packages/reference-data/data/2026-preseason/source-manifest.json`
- Create later during acquisition: normalized team/source files under `packages/reference-data/data/2026-preseason/`

**Interfaces:**

- Produce `reconcileReferenceFacts(facts): ReconciliationReport`.
- Produce `replayMembershipToCutoff(initial, transactions, cutoff): MembershipState`.
- Reports contain explicit `resolved`, `unresolved`, source IDs and resolution rationale.

- [ ] Write RED tests for conflicting club membership, conflicting status, same-day transaction ordering, a post-cutoff move, duplicate source facts and unresolved material conflict.
- [ ] Implement reconciliation/replay as pure deterministic functions.
- [ ] Add source-manifest schema pinned to the official NFL calendar/transaction sources plus contract cross-check sources.
- [ ] Begin the 32-club acquisition pass with source metadata first; never paste a current roster over the historical state.
- [ ] Run package tests/typecheck and commit `feat(reference-data): reconstruct preseason roster state`.

### Task 5: Add contract representability audit

**Files:**

- Create: `packages/reference-data/src/contractAudit.ts`
- Create: `packages/reference-data/test/contractAudit.test.ts`
- Create: `packages/reference-data/data/2026-preseason/contract-audit.json` after acquisition

**Interfaces:**

- Produce `auditContractRepresentability(referenceContract, transactionRules): ContractRepresentabilityResult`.
- Result status is exactly `exact`, `documented_transform`, or `not_representable` with machine-readable reasons.

- [ ] Write RED cases for ordinary salary/bonus contracts, future guarantees, options/void/incentive concepts unsupported by current schema, and a documented management-consequence-preserving transform.
- [ ] Implement the audit only; do not silently expand sim-core in this task.
- [ ] Generate a report over acquired contracts and classify every material gap.
- [ ] Stop and create focused sim-core follow-up tasks for any material `not_representable` classes before production seeding uses them.
- [ ] Commit `feat(reference-data): audit contract representability`.

### Task 6: Create deterministic fictional identity compiler and name-quality gates

**Files:**

- Create: `packages/league-content/package.json`
- Create: `packages/league-content/tsconfig.json`
- Create: `packages/league-content/src/names.ts`
- Create: `packages/league-content/src/fictionalize.ts`
- Create: `packages/league-content/src/types.ts`
- Create: `packages/league-content/src/index.ts`
- Create: `packages/league-content/test/fictionalIdentity.test.ts`
- Modify: `package-lock.json`

**Interfaces:**

- Produce `FictionalPersonIdentityV1`, `FictionalClubIdentityV1`, `LeagueContentV1`.
- Produce `compileFictionalIdentity(snapshot, config): LeagueContentV1`.
- Config contains explicit compiler/seed/name-policy versions.

- [ ] Write RED tests for byte-identical repeated compilation, uniqueness, exact-name rejection, cornerstone echo distance, non-joke depth names, no real reference IDs in commercial output, and stable person IDs.
- [ ] Implement deterministic naming tiers without runtime AI.
- [ ] Add human-review report output for closest name echoes/collisions.
- [ ] Run repeat-compilation hash tests and Package A-F goldens.
- [ ] Commit `feat(league-content): compile fictional preseason identities`.

### Task 7: Add persistent visual DNA and portrait renderer proof

**Files:**

- Create: `packages/league-content/src/visualIdentity.ts`
- Create: `packages/league-content/test/visualIdentity.test.ts`
- Create: `apps/mobile/src/identity/PersonPortrait.tsx`
- Create: `apps/mobile/src/identity/portraitModel.ts`
- Create: `apps/mobile/test/personPortraitContract.test.ts`
- Add curated original portrait-part assets only after the renderer contract is green

**Interfaces:**

- Produce `VisualIdentityProfileV1` and `deriveVisualIdentity(personId, seedVersion)`.
- `PersonPortrait` consumes only rights-safe presentation identity/visual DNA, never reference mapping or latent capabilities.

- [ ] Write RED deterministic/stability/collision tests and a mobile contract test proving portrait identity survives affiliation changes.
- [ ] Implement visual-DNA derivation and a tiny renderer proof behind `PersonPortrait`.
- [ ] Measure compact-list rendering; add caching only if profiling proves it necessary.
- [ ] Prove graceful fallback for missing/corrupt part assets.
- [ ] Commit `feat(identity): add persistent player visual dna`.

### Task 8: Build original 32-club identity schema and production content seed adapter

**Files:**

- Create: `packages/league-content/src/clubs.ts`
- Create: `packages/league-content/src/productionSeed.ts`
- Create: `packages/league-content/test/clubIdentity.test.ts`
- Create: `packages/league-content/test/productionSeed.test.ts`
- Modify: production seeding entry point in `packages/sim-core` only through a neutral seed/input contract, not a reference-data import

**Interfaces:**

- 32 fictional club identities each expose mark/wordmark/palette/uniform/stadium/city hooks.
- Produce a neutral `ProductionLeagueSeed` accepted by existing world construction without reference-source dependencies.

- [ ] Write RED tests for exactly 32 unique clubs, accessibility-safe identity metadata presence, deterministic content hash, preseason roster counts, and absence of reference IDs/names.
- [ ] Implement neutral seed compilation/adapter.
- [ ] Add initial authored identity kits at schema-complete quality; assets may mature incrementally but no club may be an anonymous abbreviation.
- [ ] Run seed tests plus frozen goldens/parity.
- [ ] Commit `feat(league-content): seed 32-club preseason universe`.

### Task 9: Prove identity on real R2A mobile surfaces

**Files:**

- Modify: `apps/mobile/src/team/RosterRow.tsx`
- Modify: `apps/mobile/src/team/PlayerIdentityPanel.tsx`
- Modify: `apps/mobile/src/screens/TodayScreen.tsx`
- Modify: relevant League team/list surface
- Modify/Create: one league-pulse/transaction card consuming the identity system
- Modify: `qa/visual/first-hour.spec.ts`
- Create: targeted R2A visual/identity contract tests

**Interfaces:**

- All surfaces consume production presentation identity through shared identity components.
- No surface accesses development reference mappings.

- [ ] Write RED source/behavior contracts proving the same person portrait appears across roster/profile/news contexts and two clubs remain visually distinguishable beyond recoloring.
- [ ] Integrate identity without changing football authority/read-model boundaries.
- [ ] Update Playwright baselines only after human visual inspection shows material improvement.
- [ ] Run aggressive roster-scroll performance checks with portraits enabled.
- [ ] Commit `feat(mobile): bring preseason universe identity into product`.

### Task 10: R2A acceptance and provenance freeze

**Files:**

- Create: `docs/release/R2A_PRODUCTION_UNIVERSE_ACCEPTANCE.md`
- Create: `evidence/r2a/reference-validation.md`
- Create: `evidence/r2a/identity-performance.md`
- Update: canonical recovery ledger

**Interfaces:**

- Acceptance records exact snapshot ID/hash, content compiler version/hash, unresolved discrepancies, contract/rules exceptions and device evidence.

- [ ] Run 32-club completeness and stale-data reports; zero material unresolved discrepancy is required for production-ready status.
- [ ] Run repeat compilation twice and assert byte-identical output/hash.
- [ ] Run all reference/league-content/sim-core/mobile tests, workspace typecheck, lint, Prettier, `git diff --check`, Package A-F goldens/Hermes parity and iOS export.
- [ ] Run physical iPhone roster/profile/Today/League identity pass, aggressive scroll, Dynamic Type and Reduce Motion checks.
- [ ] Record visual verdict honestly; screenshots that still read as generic SaaS or repeated AI faces fail R2A even if tests pass.
- [ ] Conduct whole-branch adversarial review; any critical/important finding gets a RED regression test before the fix.
- [ ] Commit acceptance only after fresh verification; push remains a separate explicit action.
