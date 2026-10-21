# Preseason Cap Fidelity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make August 2026 production cap position and cap legality date-aware, club-specific and faithful to the NFL offseason Top-51 framework without changing frozen synthetic Package A-F behavior.

**Architecture:** Preserve the existing legacy cap path for rules that omit production policy. Add optional public player service/origin facts, optional 2026 offseason cap rules and organization cap adjustments, then expose a new date-aware cap calculator used only by production-policy transaction paths. Missing production facts fail closed; no value is inferred from age, hidden capability or roster role.

**Tech Stack:** TypeScript, Vitest, deterministic sim-core pure functions, reference-data provenance/audits.

**Spec:** `docs/superpowers/specs/2026-10-20-sport-sim-r2a-production-universe-identity-design.md`

## Global Constraints

- Package A-F fixtures, event-chain heads, goldens and Package F read-model hash must remain unchanged when production policy is omitted.
- The authoritative source hierarchy and stop-line rulings in `docs/superpowers/research/2026-10-20-nfl-cap-accounting-evidence-matrix.md` are binding.
- 2026 league base salary cap is 301,200,000; club adjusted cap may differ through sourced organization adjustments/carryover.
- 2026 credited-season minimum salary table is: 0=885,000; 1=1,005,000; 2=1,075,000; 3=1,145,000; 4-6=1,215,000; 7+=1,300,000.
- Credited seasons and accrued seasons are distinct public facts and may not be collapsed into one generic experience value.
- Production cap calculations are date-aware; Aug. 5 lies inside the offseason Top-51 window and Sept. 9, 2026 begins regular-season accounting.
- Missing public service/origin/carryover facts fail closed for any production operation that requires them.
- No CPU or human decision path may read hidden player capability values to resolve cap/accounting rules.
- Unsupported mechanisms such as exact future-guarantee present value and veteran salary benefit remain blocked until separately proven.

## Review Focus

- The 51st/52nd contract boundary changes deterministically when two contracts differ by one unit; insertion order never changes the result.
- A player outside the Top 51 still contributes signing-bonus proration and any CBA-required Paragraph 5 excess rather than dropping to zero cap cost.
- Credited seasons and drafted/undrafted origin alter outside-Top-51 treatment only where the declared policy requires them; missing facts reject instead of guessing.
- A club's adjusted cap is league base plus its authoritative organization adjustment; positive and negative adjustments affect preview and commit legality identically.
- Sept. 8 uses offseason accounting and Sept. 9 uses regular-season accounting, with the exact same contracts producing the expected regime change.

---

### Task 1: Add optional public player service and entry-origin facts

**Files:**

- Modify: `packages/sim-core/src/packageCSeedParse.ts`
- Modify: `packages/sim-core/src/roster.ts`
- Test: `packages/sim-core/test/packageCSeed.test.ts`
- Test: `packages/sim-core/test/packageFRecoveryR1Parity.test.ts`

**Interfaces:**

- Extend `SeedPlayer` and `PlayerRecord` with optional `creditedSeasons?: number`, `accruedSeasons?: number`, and `leagueEntry?: { kind: 'drafted'; draftSeason: number; round: number } | { kind: 'undrafted'; entrySeason: number } | { kind: 'other'; entrySeason: number }`.
- Omission preserves legacy normalized shape/serialization exactly.

- [ ] Write RED parser/seed tests proving valid production facts survive seed->world, malformed counts/origin fail closed, accrued and credited values stay distinct, and omission adds no legacy field.
- [ ] Implement optional parse/normalization only; do not change cap behavior yet.
- [ ] Run seed validation, world/replay tests and frozen Package F parity.
- [ ] Commit `feat(sim-core): add public player service facts`.

### Task 2: Declare opt-in offseason cap rules and organization adjustments

**Files:**

- Modify: `packages/sim-core/src/economy.ts`
- Modify: `packages/sim-core/src/packageCSeedParse.ts`
- Modify: `packages/sim-core/src/contracts.ts`
- Test: `packages/sim-core/test/transactionRules.test.ts`
- Test: `packages/sim-core/test/packageCSeed.test.ts`
- Test: new `packages/sim-core/test/organizationCapAdjustments.test.ts`

**Interfaces:**

- Add optional production cap configuration under the existing `nfl_2026_signing_bonus_v1` policy with `offseasonTopContractCount: 51`, `regularSeasonStart: '2026-09-09'`, and an experience-indexed minimum-salary table.
- Extend `PackageCSubstrateSeed` with optional `organizationCapAdjustments?: readonly SeedOrganizationCapAdjustment[]` and `ContractsState` with optional `capAdjustments?: readonly OrganizationCapAdjustment[]`. Legacy worlds omit the property entirely rather than storing an empty array.
- Define `OrganizationCapAdjustment` as `{ id: RecordId; organizationId: EntityId; season: number; direction: 'credit' | 'debit'; amount: MoneyAmount; reason: string; sourceRecordId: RecordId }`. No signed money amount is stored; adjusted cap applies credits minus debits and must remain a safe non-negative integer.
- Legacy rules/state omit both structures byte-for-byte.

- [ ] Write RED parser tests for exact 2026 values, malformed date/table/count rejection and legacy omission.
- [ ] Write RED state tests for credit/debit adjustments, duplicate record-id rejection, safe adjusted-cap bounds and deterministic order independence.
- [ ] Implement minimal optional rules/state support.
- [ ] Run transaction-rule/state tests plus A-F parity.
- [ ] Commit `feat(sim-core): declare preseason cap policy`.

### Task 3: Implement pure date-aware Top-51 cap position

**Files:**

- Create: `packages/sim-core/src/nflCapAccounting.ts`
- Modify: `packages/sim-core/src/index.ts`
- Test: new `packages/sim-core/test/nflTop51Cap.test.ts`

**Interfaces:**

- Add `capPositionAt(world, tx, organizationId, logicalDate): CapPosition` for production policy.
- Add a pure per-agreement breakdown returned by `capCommitmentBreakdownAt(...)` so ranking and excluded-contract charges are independently inspectable in tests and product diagnostics.
- Legacy `capPosition(...)` remains unchanged.

- [ ] Write hand-calculated RED tests for 50/51/52 contracts, a one-unit 51st/52nd swap, signing-bonus proration outside the Top 51, applicable outside-Top-51 Paragraph 5 treatment, credited-season thresholds, and missing-fact refusal.
- [ ] Add RED tests proving positive/negative organization adjustments alter the cap but not contract ordering.
- [ ] Add RED tests proving Aug. 5 and Sept. 8 use offseason accounting, while Sept. 9 uses regular-season full-roster accounting.
- [ ] Implement the pure calculator with stable explicit tie-breaking by agreement id after charge comparison.
- [ ] Add conservation/property tests proving each agreement's cap components are counted exactly once in the correct bucket and input ordering cannot change output.
- [ ] Deliberately mutate the comparator/boundary once and prove the 51st/52nd tests fail; restore implementation and record the receipt.
- [ ] Commit `feat(sim-core): add preseason top 51 cap accounting`.

### Task 4: Route production transaction legality and previews through `capPositionAt`

**Files:**

- Modify: `packages/sim-core/src/acquisitionImpact.ts`
- Modify: `packages/sim-core/src/acquisitionView.ts`
- Modify: `packages/sim-core/src/waiverCommands.ts`
- Modify: `packages/sim-core/src/freeAgencyCommands.ts`
- Modify: trade/contract preview modules discovered by call-site search
- Test: existing acquisition/free-agency/waiver/trade suites plus new `packages/sim-core/test/preseasonCapPreviewCommitParity.test.ts`

**Interfaces:**

- Production-policy cap legality accepts the world logical date and calls `capPositionAt`; legacy rules retain `capPosition`.
- Preview and authoritative commit share the same calculator; there is no duplicated Top-51 formula.

- [ ] Enumerate every `capPosition`, `organizationCommitments`, and cap-legality call site before editing; add the list to the task receipt.
- [ ] Write RED preview-vs-commit tests for signing, claim and trade at Aug. 5 with the 51st/52nd boundary affected by the transaction.
- [ ] Route only production-policy paths through `capPositionAt`.
- [ ] Prove exact-cap is legal and one unit over is rejected under both offseason and regular-season regimes.
- [ ] Run fault/retry atomicity and deterministic replay tests for each mutated transaction class.
- [ ] Commit `feat(sim-core): route production cap legality by date`.

### Task 5: Model experience-sensitive waiver eligibility separately from cap accounting

**Files:**

- Modify: `packages/sim-core/src/economy.ts`
- Modify: `packages/sim-core/src/waiverCommands.ts`
- Modify: `packages/sim-core/src/contractCommands.ts` (actual `CommitReleaseProposal` routing point)
- Test: `packages/sim-core/test/waivers.test.ts`
- Test: `packages/sim-core/test/transactionRules.test.ts`

**Interfaces:**

- Add an opt-in production waiver eligibility policy based on public credited-season facts and the declared seasonal waiver window.
- Do not infer eligibility from age, contract value or hidden capability.

- [ ] Cross-check the exact 2026 waiver-window dates/rules against NFL/CBA authority before writing constants.
- [ ] Write RED tests for fewer-than-four credited seasons, four-plus credited seasons during the veteran direct-release window, four-plus after the waiver deadline transition, and missing credited-season fact.
- [ ] Implement the smallest production-only policy; leave legacy blanket policy unchanged.
- [ ] Run waiver replay/atomicity, Package F parity and full focused transaction regression.
- [ ] Commit `feat(sim-core): add nfl waiver eligibility policy`.

### Task 6: Make reference-data acquisition prove cap inputs before production seed

**Files:**

- Modify: `packages/reference-data/src/types.ts`
- Modify: `packages/reference-data/src/contractAudit.ts`
- Add/modify reference audit modules for player service facts and club cap adjustments
- Test: `packages/reference-data/test/contractAudit.test.ts`
- Test: new reference-data preseason-cap audit tests

**Interfaces:**

- Reference player facts carry sourced credited/accrued seasons and entry origin when production rules require them.
- Reference clubs carry sourced 2026 adjusted-cap inputs/carryover rather than a remembered cap-space number.
- Production readiness report gains explicit blockers for missing Top-51 inputs, unsupported veteran salary benefit, future-guarantee present value, and unsupported cap adjustments.

- [ ] Write RED audit tests proving a contract/player/club with missing required cap facts blocks production seeding.
- [ ] Keep `future_guarantee_acceleration_timing_unsupported` blocked until present-value semantics exist; Task 2/3 signing-bonus work must not remove it.
- [ ] Add deterministic provenance/checksum coverage for sourced cap inputs.
- [ ] Run all reference-data tests and repeated compilation checksum proof.
- [ ] Commit `feat(reference-data): audit preseason cap fidelity`.

### Task 7: Final adversarial acceptance

**Files:**

- Update: `docs/superpowers/research/2026-10-20-nfl-cap-accounting-evidence-matrix.md`
- Update: SDD progress/evidence receipts only

- [x] Re-read CBA/NFL evidence against every implemented constant and algorithm; record source + rule section for each.
- [x] Run hand-calculated oracle fixtures independent of implementation helpers.
- [x] Run deliberate mutation probes for Top-51 count, boundary date, credited-season tier and club adjustment sign; each probe must make an owning test fail.
- [x] Run complete project test suite, workspace typecheck, lint, Prettier, diff check, A-F goldens, Hermes parity if applicable, frozen Package F read-model parity and iOS export if shared code reaches mobile build.
- [x] Perform whole-diff adversarial review for hidden-truth access, duplicated accounting formulas, integer overflow/rounding, missing-fact fallbacks and legacy shape drift.
- [x] Commit only after fresh evidence is clean; do not push without explicit permission.

**Task 7 acceptance receipt:** primary-source review revalidated CBA Article 13 §6(a)(i), §6(b)(i)-(ii), and §6(d)(iv), plus official 2026 cap/minimum/calendar facts. Independent oracle fixtures were green after four deliberate mutations proved their owning tests fail. Final adversarial review found and closed two production fail-closed classes: missing organization-adjustment ledgers could be treated as zero, and the named NFL signing-bonus policy could be paired with contradictory proration/assignment/guarantee/designation constants. Focused acceptance after those fixes was 20 files / 289 tests green.

Complete acceptance: 213 discovered project test files passed in 71/71 fresh-process shards with normal assertions/timeouts; workspace typecheck passed; lint passed with zero errors and one unrelated pre-existing `Array<T>` style warning in `packages/reference-data/test/reconcile.test.ts`; A-F goldens all matched; Hermes D/E/F all matched; frozen Package F recovery/read-model parity was 1/1 exact; fresh iOS export produced the Hermes bundle successfully; `git diff --check` was clean. Full Prettier is re-run after formatting this final SDD receipt.
