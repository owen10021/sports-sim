# 2026 Preseason List Transitions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add authoritative preseason PUP/NFI/international-exempt list transitions while preserving generic roster moves, rights, medical authority and frozen deterministic behavior.

**Architecture:** Add an optional 2026 designation timing policy to transaction season rules and a dedicated roster designation proposal/commit path. The new command reuses the shared roster authority/decision gate and creates a new membership record; release/waiver/trade and medical clearance remain separate domains.

**Tech Stack:** TypeScript, Vitest, existing sim-core command router/transaction gate.

**Spec:** `docs/superpowers/specs/2026-10-24-preseason-list-transitions-design.md`

## Global Constraints

- Preserve Package A-F goldens exactly.
- Do not overload `roster_status_v1`.
- Do not manufacture medical clearance or hidden health truth.
- Do not create/transfer/terminate contract rights.
- Legacy rulesets omit the new policy with byte-compatible behavior.
- New timing rules fail closed when policy is absent or malformed.

## Review Focus

- Reserve PUP/NFI before final reduction must reject without mutation.
- International exemption cannot be silently retained as a special non-counting state after its expiry path opens.
- A list transition must not clear or rewrite medical state.
- A protected player constraint must be able to stop the exact list transition.
- Same-day chained transitions must not create overlapping memberships.

---

### Task 1: Ruleset-owned final-reduction timing

**Files:**
- Modify: `packages/sim-core/src/economy.ts`
- Test: `packages/sim-core/test/preseasonRosterListTransitions.test.ts`

**Interfaces:**
- Produces: optional `TransactionSeasonRules.rosterDesignationPolicy` with version `nfl_2026_preseason_designations_v1` and `finalReductionDate`.
- Produces: `rosterDesignationPolicyForDate(tx, date)` or equivalent fail-closed helper consumed by Task 2.

- [ ] Write RED tests proving the exact 2026 policy parses, malformed/wrong-version/wrong-date policy rejects, and omission preserves legacy season-rule shape.
- [ ] Run the focused test and observe missing-policy failures.
- [ ] Implement the smallest parser/type/helper surface; pin production policy date to `2026-08-30` when this version is declared.
- [ ] Run focused tests GREEN.
- [ ] Commit the policy slice.

### Task 2: Dedicated list-transition command

**Files:**
- Modify: `packages/sim-core/src/rosterCommands.ts`
- Modify: `packages/sim-core/src/commandRouter.ts`
- Test: `packages/sim-core/test/preseasonRosterListTransitions.test.ts`

**Interfaces:**
- Produces: `ROSTER_DESIGNATION_TERMS_TYPE = 'roster_designation_transition_v1'`.
- Produces: `CommitRosterDesignationTransitionProposal` with the five spec actions.

- [ ] Write RED command tests for PUP/NFI clear-to-active, PUP/NFI to reserve, international-exempt clear, pre-deadline rejection, wrong designation rejection, reserve-capacity rejection, rights preservation, medical-state preservation, same-day rejection and deterministic event/receipt behavior.
- [ ] Run focused tests and verify failures are the absent command/policy behavior.
- [ ] Add the command type/router registration and strict terms parser.
- [ ] Implement the transition through `commitAuthorizedDomainChange`, closing the old membership and opening exactly one new membership with the spec’s status/designation.
- [ ] Use protected change `{ kind: 'roster_designation', action }` and preserve all rights/medical state.
- [ ] Run focused tests GREEN.
- [ ] Commit the command slice.

### Task 3: Compatibility and canonical checkpoint

**Files:**
- Modify: `docs/handoff/canonical/RECOVERY_CANON_CODE_LEDGER.md`

**Interfaces:**
- Consumes: Tasks 1-2.
- Produces: durable verified transition checkpoint and explicit remaining regular-season/list-deadline automation gaps.

- [ ] Run focused roster/designation/game-day tests plus relevant command-router tests.
- [ ] Run full reference-data and league-content suites.
- [ ] Run whole-workspace typecheck, targeted ESLint/Prettier and `git diff --check`.
- [ ] Run Package A-F golden checks and confirm Package F read-model hash remains exact.
- [ ] Append exact verification and remaining non-goals to the canonical ledger.
- [ ] Stage only owned files, verify staged diff, and commit locally.
