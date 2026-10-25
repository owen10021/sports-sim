# R2A Production Front-Office Bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every rights-safe production club a legitimate GM authority seat and prove Package F/mobile can consume the 32-club production universe.

**Architecture:** Add structural owner/GM seats to the existing production seed through normal organization substrate data. Export deterministic seat-ID helpers from league-content, then derive a separate 32-club production franchise list in mobile without switching the app's default seed prematurely.

**Tech Stack:** TypeScript, Vitest, existing sim-core seed/authority/Package F read-model APIs.

**Spec:** `docs/superpowers/specs/2026-10-25-r2a-production-front-office-bridge-design.md`

## Global Constraints

- Reuse existing role episodes, authority grants, Package F read models and ProductSession semantics.
- GM gets no veto, organizational-authority root, medical-clearance authority or workload-usage authority.
- Do not add personality, ratings, medical truth or private evaluation truth to structural seats.
- Do not change current production contract blocker policy in this plan.
- Do not switch the default mobile career seed until the real production population materializes.
- Preserve the two unrelated protected untracked files.

## Review Focus

- Every club gets exactly one active owner and one active GM seat, with IDs that cannot collide with fictional player IDs.
- GM operational rights work at the August 5 start date and owner hierarchy still exists.
- Package F roster/profile reads work for all 32 clubs and do not introduce hidden rating/potential/XP fields.
- The mobile production franchise list matches the exact seeded club/GM pairs and authored palettes.
- Existing production boot/persistence determinism and Package A-F frozen outputs remain unchanged except for the intentionally expanded production fixture world.

---

### Task 1: Seed 32 production owner/GM seats

**Files:**

- Create: `packages/league-content/src/frontOffice.ts`
- Modify: `packages/league-content/src/index.ts`
- Modify: `packages/league-content/src/productionSeed.ts`
- Test: `packages/league-content/test/productionSeed.test.ts`

**Interfaces:**

- Produces `productionOwnerPersonId(clubId: string): string`
- Produces `productionGmPersonId(clubId: string): string`
- Produces `productionFrontOfficeSubstrate(clubIds: readonly string[], effectiveFrom: string)` returning initial person entities, role episodes, and authority grants.

- [ ] Add a failing production-seed test asserting 32 GM roles, 32 owner roles and Package F roster/profile reads for all 32 GM seats.
- [ ] Run the focused production-seed suite and observe RED because the front-office helpers/seed data do not exist.
- [ ] Implement deterministic seat IDs and seed organization substrate with the approved role/rights matrix.
- [ ] Re-run focused production-seed and league-content typecheck to GREEN.
- [ ] Commit the Task 1 code/tests/spec/plan only when diff/style checks are clean.

### Task 2: Derive the 32-club mobile production franchise catalog

**Files:**

- Modify: `apps/mobile/src/product/productCareerConfig.ts`
- Test: `apps/mobile/test/productCareerConfig.test.ts`
- Modify: `docs/handoff/canonical/RECOVERY_CANON_CODE_LEDGER.md`

**Interfaces:**

- Consumes `PRODUCTION_CLUB_IDENTITIES` and `productionGmPersonId` from league-content.
- Produces `PRODUCTION_PLAYABLE_FRANCHISES: readonly PlayableFranchise[]`.

- [ ] Add a failing mobile config test expecting 32 unique production franchises whose club/GM IDs match league-content and whose colors match authored production palettes.
- [ ] Run the focused mobile test and observe RED because the production catalog is absent.
- [ ] Add the derived production catalog without changing `PACKAGE_F_CAREER_SEED`, `PACKAGE_F_CAREER_RULESET` or current synthetic default list.
- [ ] Run focused mobile config tests, mobile typecheck, league-content tests/typecheck, targeted Prettier and `git diff --check`.
- [ ] Run native A-F and Hermes D/E/F deterministic gates because seed authority code changed.
- [ ] Record exact acceptance in the canonical ledger and commit Task 2.
