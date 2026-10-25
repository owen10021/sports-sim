# 2026 Preseason Cutdown Deadline Implementation Plan

> **Execution:** use the established Superpowers TDD + verification workflow in the existing `package-g` worktree.

**Goal:** Prevent the simulation calendar from advancing beyond the 2026 final roster reduction while any club still has illegal roster counts or unresolved preseason-only designations.

**Spec:** `docs/superpowers/specs/2026-10-24-preseason-cutdown-deadline-design.md`

### Task 1: Neutral deadline-compliance report

**Files:**

- Modify: `packages/sim-core/src/rosterCalendar.ts`
- Test: `packages/sim-core/test/preseasonCutdownDeadline.test.ts`

- [x] RED: prove deterministic blockers for over-limit active/reserve/practice-squad counts, active PUP/NFI, and international-exempt state; prove reserve PUP/NFI is legal.
- [x] Implement a pure, sorted compliance report using existing roster-capacity/date semantics.
- [x] GREEN focused tests and typecheck.

### Task 2: Calendar crossing gate

**Files:**

- Modify: `packages/sim-core/src/commandRouter.ts`
- Test: `packages/sim-core/test/preseasonCutdownDeadline.test.ts`

- [x] RED: Aug. 29 -> Aug. 30 succeeds, Aug. 29 -> Aug. 31 rejects if unresolved, Aug. 30 -> Aug. 31 rejects if unresolved, and rejected commands consume no RNG/events/revision.
- [x] RED: after legal list resolution/cutdown the calendar advances; policy omission preserves legacy behavior.
- [x] Implement the pre-RNG calendar gate only when target date crosses beyond final reduction.
- [x] GREEN focused tests.

### Task 3: Compatibility checkpoint

**Files:**

- Modify: `docs/handoff/canonical/RECOVERY_CANON_CODE_LEDGER.md`

- [x] Run focused roster/calendar/designation suites.
- [x] Run league-content and reference-data suites.
- [x] Run whole-workspace typecheck, ESLint, Prettier and `git diff --check`.
- [x] Run Package A-F goldens and pin Package F read-model hash.
- [x] Append canonical receipt, mark plan complete, stage only owned files and commit locally.
