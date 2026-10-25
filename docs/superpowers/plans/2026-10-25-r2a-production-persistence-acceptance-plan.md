# R2A Production Persistence Acceptance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove production-universe genesis can be sealed, persisted, reloaded, and replay-verified through the existing sim-core persistence contract.

**Architecture:** Reuse the authoritative production boot path and sim-core persistence APIs. Add no second save model and do not weaken current production-readiness blockers.

**Tech Stack:** TypeScript, Vitest, existing `@sport-sim/sim-core` persistence/replay APIs.

**Spec:** `docs/superpowers/specs/2026-10-25-r2a-production-persistence-acceptance-design.md`

## Global Constraints

- Reuse existing `CareerStore`, snapshot, replay, and world-authority paths.
- Do not change V44 blocker policy in this plan.
- Preserve deterministic replay and no hidden production mutation path.
- Do not stage the unrelated protected spec or `figma-direction-b.png`.

## Review Focus

- Genesis metadata is derived from the real kernel, not hand-authored constants.
- Store export/import does not alter snapshot hashes or world fingerprints.
- Replay verification operates on the rehydrated store.
- Production bootstrap remains fail-closed when compile inputs are blocked.
- Existing package A-F deterministic contracts remain untouched.

---

### Task 1: Production boot + sealed genesis

**Files:**

- Modify: `packages/league-content/src/productionSeed.ts`
- Test: `packages/league-content/test/productionSeed.test.ts`

**Interfaces:**

- Consumes: `compileAndBootProductionLeague(...)`, `WorldKernel.fromGenesis(...)`, `sealSnapshot(...)`
- Produces: `compileBootAndSealProductionLeague(...)` returning `{ seed, world, snapshot }`

- [ ] Write a failing test that imports `compileBootAndSealProductionLeague`, boots the 32-club fixture, and asserts snapshot world equality, revision 0, eventCount 0, and empty known command ids.
- [ ] Run only `packages/league-content/test/productionSeed.test.ts` and observe RED because the helper does not exist.
- [ ] Implement the helper by composing the existing boot path, genesis kernel, and `sealSnapshot`.
- [ ] Re-run the focused test to GREEN.
- [ ] Commit only Task 1 files plus this spec/plan if green.

### Task 2: Persistence + replay round-trip acceptance

**Files:**

- Modify: `packages/league-content/test/productionSeed.test.ts`
- Modify: `docs/handoff/canonical/RECOVERY_CANON_CODE_LEDGER.md`

**Interfaces:**

- Consumes: Task 1 `compileBootAndSealProductionLeague(...)`
- Produces: durable R2A persistence acceptance evidence

- [ ] Write a failing integration test that initializes `MemoryCareerStore`, saves genesis, exports/imports store state, reloads latest, and calls `verifyCareerReplay(...)`.
- [ ] Run focused test and observe RED on the not-yet-added acceptance path.
- [ ] Add only the minimal test wiring needed; no new persistence implementation unless the test exposes a real production gap.
- [ ] Run production-seed test, full league-content tests, league-content typecheck, targeted Prettier, and `git diff --check`.
- [ ] Record exact results in the canonical ledger and commit Task 2.
