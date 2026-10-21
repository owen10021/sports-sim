# Prepaid Contract Proration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Represent sourced, already-paid bonus proration schedules on active seeded contracts without changing cash timing or legacy A–F behavior.

**Architecture:** Add an optional `prepaidBonusProrationBySeason` schedule to contract terms. Contract cap/release/trade/extension math combines that schedule with ordinary signing-bonus proration; cash math ignores it because the payment predates the career start. Seed parsing accepts the optional schedule, while ordinary offers/new contracts continue to omit it. Reference-data may emit the schedule only from complete sourced season proration rows with no unsupported bonus semantics.

**Tech Stack:** TypeScript, Vitest, deterministic sim-core seed parsing, reference-data contract audit.

**Spec:** `docs/superpowers/specs/2026-10-20-sport-sim-r2a-production-universe-identity-design.md`

## Global Constraints

- Frozen Package A–F behavior and goldens must remain byte-identical when the optional field is absent.
- No inferred or invented bonus amounts; every seeded proration amount must come from frozen source economics.
- Prepaid proration changes cap/dead-cap consequences but never future cash.
- Trade keeps prepaid proration with the original club under the existing NFL assignment policy.
- Unsupported future guarantees, option/void years, workout/per-game/other bonuses remain blockers.

## Review Focus

- Duplicate or out-of-contract proration seasons fail closed.
- Zero/omitted schedule is behaviorally identical to current terms.
- Release and trade accelerate the combined remaining ordinary + prepaid proration exactly once.
- Assigned receiver terms do not inherit prepaid original-club proration.
- Seed parse/save/replay retains the optional schedule deterministically.

---

### Task 1: Sim-core prepaid proration semantics

**Files:**

- Modify: `packages/sim-core/src/contracts.ts`
- Modify: `packages/sim-core/src/contractMath.ts`
- Modify: `packages/sim-core/src/packageCSeedParse.ts`
- Test: `packages/sim-core/test/contracts.test.ts`
- Test: `packages/sim-core/test/packageCSeed.test.ts`

**Interfaces:**

- Consumes: existing `ContractTermsV1`, `SeasonAmount`, Package C seed contract parsing.
- Produces: optional `ContractTermsV1.prepaidBonusProrationBySeason` and equivalent optional seed field; `bonusProration` returns ordinary signing-bonus proration plus prepaid schedule.

- [ ] **Step 1:** Add RED tests proving cap charge, cash exclusion, release/trade/extension behavior, assignment stripping, duplicate/out-of-range rejection, and seed round-trip.
- [ ] **Step 2:** Run focused tests and confirm failures are caused by the missing field/semantics.
- [ ] **Step 3:** Implement the optional field, validation, parser, seed mapping, and combined proration helper with no change when omitted.
- [ ] **Step 4:** Run focused sim-core tests, typecheck, and frozen A–F goldens.
- [ ] **Step 5:** Commit the sim-core capability as one coherent change.

### Task 2: Reference-data documented transform

**Files:**

- Modify: `packages/reference-data/src/contractAudit.ts`
- Test: `packages/reference-data/test/contractAudit.test.ts`

**Interfaces:**

- Consumes: complete sourced per-season proration schedule and the Task 1 optional field.
- Produces: documented transform for already-paid proration that preserves future cap/release/trade while excluding sunk cash.

- [ ] **Step 1:** Add RED tests for a non-uniform prepaid schedule and refusal when proration source coverage is incomplete or accompanied by unsupported structural terms.
- [ ] **Step 2:** Run focused tests and confirm the current audit remains blocked.
- [ ] **Step 3:** Emit `prepaidBonusProrationBySeason` only from complete sourced proration schedules and record an explicit documented transform.
- [ ] **Step 4:** Run full reference-data tests, root typecheck, formatting, A–F goldens, and measure how many v2 blockers this capability can actually unlock.
- [ ] **Step 5:** Commit the audit integration separately.
