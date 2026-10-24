# 2026 Preseason Roster Designations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Represent the exact August 5 PUP/NFI/international-exempt roster states without changing legacy roster buckets or flattening NFL list semantics.

**Architecture:** Keep `active | reserve | practice_squad` as transaction/capacity buckets and add an optional membership designation. Counting is date/ruleset-aware; PUP/NFI availability is enforced separately from bucket status; production seeding maps only the frozen cutoff statuses proven by reference evidence.

**Tech Stack:** TypeScript, Vitest, existing sim-core ruleset/seed parser, reference-data reconstruction, league-content production seed adapter.

**Spec:** `docs/superpowers/specs/2026-10-24-preseason-roster-designations-design.md`

## Global Constraints

- Preserve Package A-F synthetic fixtures/goldens exactly.
- No reference IDs/raw source statuses in commercial runtime seed.
- No PUP/NFI/exempt flattening.
- Legacy manifests that omit the new optional fields retain exact behavior.
- CPU/user use the same authoritative legality and counting helpers.
- Unsupported future statuses fail closed.

## Review Focus

- Adding a designation must not make free agency or waivers accept PUP/NFI/exempt as target roster buckets.
- International exemption must count differently across the August 29 -> August 30 boundary without hardcoding behavior in content code.
- PUP/NFI must remain active-limit players while being unavailable for game-day activation.
- A generic roster-status move must not silently clear a list designation.
- Seed parsing and reference mapping must reject unknown designation/status values rather than coercing them.

---

### Task 1: Membership designation schema and ruleset counting policy

**Files:**

- Modify: `packages/sim-core/src/roster.ts`
- Modify: `packages/sim-core/src/packageCSeedParse.ts`
- Modify: `packages/sim-core/src/economy.ts`
- Test: `packages/sim-core/test/preseasonRosterDesignations.test.ts`
- Test: `packages/sim-core/test/preseasonRosterLimits.test.ts`

**Interfaces:**

- Produces: `RosterDesignation`, optional `RosterMembership.designation`, optional Package-C membership `designation`, and optional roster-window `internationalExemptCountsAgainstActive`.
- Produces: `countsAgainstRosterLimit(membership, limits)` and designation-aware `rosterCapacity` behavior.

- [ ] **Step 1: Write RED schema/counting tests** asserting PUP/NFI count as active, international-exempt does not count in a window with the flag `false`, does count with `true`, invalid designation fails seed parsing, and legacy rules omit the flag unchanged.
- [ ] **Step 2: Run the focused tests and observe the intended missing-field/type/behavior failures.**
- [ ] **Step 3: Implement the optional designation and window flag with explicit counting logic; do not add designations to `ROSTER_STATUSES`.**
- [ ] **Step 4: Run focused tests GREEN.**
- [ ] **Step 5: Commit the coherent schema/counting slice.**

### Task 2: Availability and mutation safety

**Files:**

- Modify: `packages/sim-core/src/roster.ts`
- Modify: `packages/sim-core/src/gameDay.ts`
- Modify: `packages/sim-core/src/rosterCommands.ts`
- Test: `packages/sim-core/test/preseasonRosterDesignations.test.ts`
- Test: `packages/sim-core/test/rosterCommands.test.ts`
- Test: relevant game-day designation test file

**Interfaces:**

- Consumes: `RosterMembership.designation` from Task 1.
- Produces: a pure football-availability helper used by game-day validation; generic roster-status command refuses designated membership.

- [ ] **Step 1: Write RED tests** proving PUP/NFI cannot be game-day active, international-exempt remains otherwise eligible, and generic status moves reject a designated player without mutating world state.
- [ ] **Step 2: Run focused tests and verify the failures are semantic, not fixture errors.**
- [ ] **Step 3: Implement the smallest shared availability helper and command guard.**
- [ ] **Step 4: Run focused tests GREEN.**
- [ ] **Step 5: Commit.**

### Task 3: Frozen cutoff proof and production adapter mapping

**Files:**

- Modify/Create: reference-data test for cutoff status receipt
- Modify: `packages/league-content/src/productionSeed.ts`
- Modify: `packages/league-content/test/productionSeed.test.ts`

**Interfaces:**

- Consumes: reconstructed August 5 membership and Task 1 designation schema.
- Produces: deterministic mapping `pup -> active+pup`, `nfi -> active+nfi`, `exempt -> active+international_exempt` with all other unsupported statuses refused.

- [ ] **Step 1: Write RED frozen-receipt tests** pinning 2,841 active / 49 reserve / 5 PUP / 4 NFI / 28 exempt and proving every cutoff exempt row resolves to anchor raw code E14.
- [ ] **Step 2: Write RED production-adapter tests** for all supported mappings and an unsupported status rejection.
- [ ] **Step 3: Run focused tests and observe the intended failures.**
- [ ] **Step 4: Implement deterministic mapping without serializing raw/reference identifiers.**
- [ ] **Step 5: Run focused tests GREEN and commit.**

### Task 4: Compatibility and durable checkpoint

**Files:**

- Modify: `docs/handoff/canonical/RECOVERY_CANON_CODE_LEDGER.md`
- Modify local SDD progress ledger if present.

**Interfaces:**

- Consumes: Tasks 1-3.
- Produces: verified checkpoint and explicit follow-up blocker for dedicated list transitions.

- [ ] **Step 1: Run relevant sim-core and league-content suites plus full reference-data regression.**
- [ ] **Step 2: Run root workspace typecheck, targeted lint/Prettier, and `git diff --check`.**
- [ ] **Step 3: Run Package A-F golden checks and confirm Package F read-model hash is unchanged.**
- [ ] **Step 4: Record exact verification and the remaining PUP/NFI/exemption transition gap in the canonical ledger.**
- [ ] **Step 5: Commit only owned files; protected unrelated spec/Figma artifacts remain unstaged.**
